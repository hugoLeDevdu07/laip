// Petite boîte à outils sans dépendance. Syntaxe volontairement ancienne : certaines télés ont un vieux navigateur.
var FAM = {
  reflexe: ['⚡', '#ffc94a'], culture: ['🧠', '#8ec5ff'], estimation: ['🎯', '#5fb8a5'], lecture: ['👁️', '#d9a6ff'], dilemme: ['🤝', '#ff9d6e'], vote: ['🗳️', '#f58fb0'],
  bluff: ['🎭', '#b8a4ff'], secoue: ['📳', '#ff6a4d'], seisme: ['🌋', '#ff8a3d'], clic: ['👆', '#ffe08a'], martele: ['✋', '#f7c873'], equilibre: ['⚖️', '#a5dc7a'], chrono: ['⏱️', '#6fd3e0'], memoire: ['🎹', '#e8b55c'], gage: ['🎤', '#ff7f9c'], destin: ['🃏', '#f6efdc'],
  intrus: ['🔍', '#bfe36b'], voix: ['🎙️', '#ff8fd0'], couleur: ['🎨', '#ffb27a'], boussole: ['🧭', '#7fd8b4'], coffre: ['🔐', '#d8c48a'], boss: ['👹', '#ff5a5a'], bombe: ['💣', '#c9ced6'], dessin: ['✏️', '#a8e0ff'], imposteur: ['🕵️', '#c3b1ff'], cible: ['🔴', '#ff7a6b'], yeux: ['💀', '#d6e07a'], sommeil: ['😴', '#9fb4ff'], ordres: ['📢', '#ffa8d8'], jamais: ['🙊', '#ffd36b'], prefere: ['⚔️', '#7fc4ff'],
  ile: ['🏝️', '#ffd27a'], peche: ['🎣', '#7cc7ff'], biere: ['🍺', '#ffbe3d'], ballon: ['🎈', '#ff9aa8'], gobelets: ['🎩', '#ffd76a'],
  tir: ['🦆', '#ffcf4a'], crepe: ['🥞', '#ffc27a'], liane: ['🐒', '#9be07a'], moutons: ['🐑', '#a9b8ff'], peinture: ['🎨', '#ff9ad0'],
  photo: ['📸', '#8fd3ff'], bal: ['🕺', '#f2c14e'], gateau: ['🎂', '#ff9cc2'], poules: ['🐔', '#ffb35c'], degaine: ['🤠', '#e8915a'],
};
// Les défis où l'on est classé. La cote ×3 y rapporte une carte si l'objectif personnel est battu.
var COTES = ['reflexe', 'culture', 'estimation', 'secoue', 'seisme', 'clic', 'martele', 'equilibre', 'chrono', 'memoire', 'intrus', 'voix', 'couleur', 'boussole', 'coffre', 'cible', 'yeux', 'sommeil', 'ordres', 'ile', 'peche', 'biere', 'ballon', 'gobelets', 'tir', 'crepe', 'liane', 'moutons', 'peinture', 'photo', 'bal', 'gateau', 'poules', 'degaine'];
var EQUIPES = [['Corail', '#ff6a4d'], ['Menthe', '#7fd8b4']], ENCRES = ['#10231f', '#ff6a4d', '#2f8fd0', '#2f9e6b', '#e0a000'];
// Une page ouverte avant une mise à jour se recharge seule, une fois. Si ça ne suffit pas, un bouton le propose : jamais de boucle, jamais de page figée.
var Fraicheur = { essai: (location.search.match(/[?&]r=([^&]*)/) || [])[1] || '', recharger: function (raison) {
  raison = encodeURIComponent(raison || 'panne'); if (Fraicheur.essai === raison) { Fraicheur.proposer(); return false; }
  location.replace(location.pathname + '?r=' + raison + location.search.replace(/[?&]r=[^&]*/, '').replace(/^\?/, '&')); return true;
}, proposer: function () {
  if (document.querySelector('.perimee')) return;
  document.body.appendChild(h('div.perimee', { role: 'alert' }, h('b', {}, 'Cette page n’est pas à jour.'), h('button', { type: 'button', onclick: function () { Fraicheur.essai = ''; Fraicheur.recharger('main' + Date.now()); } }, 'Recharger')));
} };
if (Fraicheur.essai) try { history.replaceState(null, '', location.pathname + location.search.replace(/[?&]r=[^&]*/, '').replace(/^&/, '?') + location.hash); } catch (e) { /* sans importance */ }
// Tout texte passe par textContent : un pseudo ne peut jamais devenir du code.
function h(sel, attrs) {
  var m = sel.split('.'), e = document.createElement(m[0] || 'div'), i;
  if (m.length > 1) e.className = m.slice(1).join(' ');
  for (var k in attrs || {}) {
    var v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'svg') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (i = 2; i < arguments.length; i++) ajouter(e, arguments[i]);
  return e;
}
function ajouter(e, c) {
  if (c === null || c === undefined || c === false) return;
  if (Array.isArray(c)) c.forEach(function (x) { ajouter(e, x); });
  else e.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
}
function remplir(e) { while (e.firstChild) e.removeChild(e.firstChild); for (var i = 1; i < arguments.length; i++) ajouter(e, arguments[i]); return e; }

var Jeton = {
  lire: function () { try { return localStorage.getItem('laip'); } catch (e) { return Jeton.v; } },
  ecrire: function (t) { Jeton.v = t; try { if (t) localStorage.setItem('laip', t); else localStorage.removeItem('laip'); } catch (e) { /* navigation privée */ } },
};
function api(chemin, corps) {
  var o = { headers: { 'x-jeton': Jeton.lire() || '' } };
  if (corps) { o.method = 'POST'; o.headers['content-type'] = 'application/json'; o.body = JSON.stringify(corps); }
  return fetch(chemin, o).then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.erreur || 'Erreur'); e.code = r.status; throw e; } return j; }); });
}
function agir(a) { return api('/api/action', a).catch(function (e) { dire(e.code ? e.message : 'Le PC ne répond plus. Vérifie le Wi-Fi.'); }); }
function dire(texte, duree) {
  var e = h('div.annonce', {}, texte); document.getElementById('annonces').appendChild(e);
  setTimeout(function () { e.remove(); }, duree || 3200);
}
function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }
function quand(t) {
  var j = Math.floor((Date.now() - t) / 864e5), d = new Date(t);
  if (j < 1 && new Date().getDate() === d.getDate()) return 'aujourd’hui à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}
function jetonJoueur(j, plus) { return h('span.pion' + (plus || ''), { style: '--c:' + j.couleur }, j.emoji); }

// L'œil de la Bête endormie, sur le téléphone et sur la télé. poser('dort' | 'fremit' | 'ouvre') change ce qu'on voit.
function OeilBete() {
  var vu = null, DIT = { dort: 'Elle dort', fremit: 'Elle frémit…', ouvre: 'Elle te regarde !' }, t = h('b', {}, ''), el = h('div.oeil-bete', {}, h('div.globe', {}, h('i.iris'), h('i.paupiere')), t);
  return { el: el, poser: function (etat) { if (etat === vu) return false; vu = etat; el.className = 'oeil-bete ' + etat; t.textContent = DIT[etat]; return true; } };
}

// Compte à rebours : le serveur envoie le temps restant, l'écran le décompte lui-même.
var Temps = { fin: 0, total: 1, cle: null, pause: false };
function reglerTemps(s) {
  Temps.cache = s.reste === null && s.phase === 'defi';
  if (s.reste === null) { Temps.fin = 0; return; }
  if (Temps.cle !== s.cle) { Temps.cle = s.cle; Temps.total = Math.max(1, s.reste); }
  Temps.fin = Date.now() + s.reste; Temps.pause = s.pause; Temps.reste = s.reste;
}
setInterval(function () {
  var r = Temps.pause ? Temps.reste : Math.max(0, Temps.fin - Date.now()), b = document.querySelectorAll('.sablier i');
  for (var i = 0; i < b.length; i++) { b[i].style.transform = 'scaleX(' + Math.min(1, r / Temps.total) + ')'; b[i].parentNode.classList.toggle('presse', r < 5000 && !Temps.pause && !Temps.cache); b[i].parentNode.classList.toggle('tiede', r >= 5000 && r / Temps.total < 0.5); b[i].parentNode.style.opacity = Temps.cache ? 0 : 1; }
}, 150);
// Le 3, 2, 1 : le chiffre suit le temps restant donné par le PC, donc tous les écrans comptent ensemble, même après une pause.
var Decompte = { suivre: function (el) {
  var vu = null, m = setInterval(voir, 40);
  function voir() {
    var r = Temps.pause ? Temps.reste : Math.max(0, Temps.fin - Date.now()), n = Math.min(3, Math.ceil(r / 1000));
    if (vu !== null && !document.documentElement.contains(el)) return clearInterval(m);
    if (n === vu) return; vu = n; el.textContent = n || 'GO'; el.classList.remove('bat'); void el.offsetWidth; el.classList.add('bat');
    Son.jouer([[n ? 520 : 1040, 0, n ? 0.16 : 0.5]], 'square'); Effets.vibrer(n ? 60 : 180); if (!n) clearInterval(m);
  } setTimeout(voir, 0);
} };
function sablier() { return h('div.sablier', {}, h('i')); }

// Les emojis de 2020 et après (plume, crochet, théière, ninja…) : Windows 10 ne les connaît pas et dessine un carré. On regarde si l'appareil les a, en couleurs ; sinon, une petite police les ajoute.
// Elle se glisse dans les familles déjà nommées partout, avec les mêmes réglages que Bricolage (style.css), et ne sert que pour ces signes. Un navigateur qui ne sait pas la lire garde son carré.
// Fonction autonome : cree.js la recopie telle quelle dans le cadre des jeux créés.
function ajouterEmojis(base) {
  if (!window.FontFace || !document.fonts || !document.fonts.add) return;
  var c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 24; if (!g) return;
  var connu = ['\ud83e\udeb6', '\ud83e\udee8'].every(function (e) { // la plume (2020) et le visage qui tremble (2022)
    g.clearRect(0, 0, 24, 24); g.fillStyle = '#000'; g.font = '18px sans-serif'; g.fillText(e, 1, 19); var d = g.getImageData(0, 0, 24, 24).data, i;
    for (i = 0; i < d.length; i += 4) if (d[i + 3] > 90 && Math.max(d[i], d[i + 1], d[i + 2]) > 60) return true; return false;
  });
  if (!connu) ['Bricolage', 'Segoe UI Emoji'].forEach(function (nom) {
    var f = new FontFace(nom, 'url(' + base + '/polices/emojis.woff2) format("woff2") tech(color-COLRv1)', { weight: '200 800', stretch: '75% 100%', unicodeRange: 'U+1F6D6-1F6DF,U+1F6FB-1F6FF,U+1F7F0,U+1F90C,U+1F972,U+1F977-1F979,U+1F9A3-1F9A4,U+1F9AB-1F9AD,U+1F9CB-1F9CC,U+1FA74-1FA77,U+1FA7B-1FA7F,U+1FA83-1FA8F,U+1FA96-1FAFF' });
    f.load().then(function () { document.fonts.add(f); }, function () { /* navigateur trop ancien */ });
  });
}
try { ajouterEmojis(''); } catch (e) { /* le carré reste */ }

// Sons fabriqués à la volée, sans fichier.
var Son = { ctx: null, actif: false, coupe: false,
  // Coupé sur ce téléphone seulement : la page ne prend plus du tout le son, et la musique d'une autre application continue. Le choix est retenu.
  couper: function (v) {
    Son.coupe = v; try { localStorage.setItem('laip-muet', v ? '1' : ''); } catch (e) { /* navigation privée */ }
    if (v) { Voix.taire(); Musique.jouer(null); Son.actif = false; Son.rendre(); } else Son.debloquer();
    Ambiance.cle = null; [].forEach.call(document.querySelectorAll('.bouton-son'), Son.peindre);
  },
  rendre: function () {
    if (Micro.flux || Micro.attend) return; var c = Son.ctx; Son.dort = 0; function auto() { if (Son.coupe) Son.session('auto'); }
    if (c && c.state !== 'suspended') c.suspend().then(auto, auto); else auto();
  },
  peindre: function (b) {
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>' + (Son.coupe ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9.5a3.6 3.6 0 0 1 0 5M18.3 6.8a7.4 7.4 0 0 1 0 10.4"/>') + '</svg>';
    b.classList.toggle('son-coupe', Son.coupe); b.setAttribute('aria-label', Son.coupe ? 'Remettre le son de ce téléphone' : 'Couper le son de ce téléphone');
  },
  bouton: function () {
    var b = h('button.croix.bouton-son', { type: 'button', onclick: function () { Son.couper(!Son.coupe); dire(Son.coupe ? 'Son coupé sur ce téléphone.' : 'Son remis sur ce téléphone.'); } }); Son.peindre(b); return b;
  },
  // Avant une écoute demandée par le joueur : dit pourquoi rien ne sort.
  refuse: function () { if (Son.coupe) dire('Le son de ce téléphone est coupé. Touche le haut-parleur barré, en haut, pour le remettre.', 5000); return Son.coupe; },
  // Prépare le son de cet écran sans le rendre bavard. « playback » : un iPhone en mode silencieux joue quand même (iOS 17 et plus).
  debloquer: function (micro) {
    var C = window.AudioContext || window.webkitAudioContext; if (!C || Son.coupe && !micro) return false; // le micro a besoin du moteur audio, même son coupé
    Son.session('playback'); Son.dernier = Date.now();
    Son.ctx = Son.ctx || new C(); if (Son.ctx.state !== 'running') { var p = Son.ctx.resume(); if (p && p.then) p.then(function () { Son.dort = 0; }, function () { /* pas de geste */ }); } return true;
  },
  // Tant que la session est « playback », un iPhone coupe tout micro ouvert (norme Audio Session). Le micro passe donc avant tout, dès la demande.
  session: function (type) { var a = navigator.audioSession; if (a && a.type !== type && !Micro.flux && !Micro.attend) try { a.type = type; } catch (e) { /* ancien iOS */ } },
  dernier: 0, dort: 0,
  // À appeler avant chaque son. Faux si cet écran n'a pas encore le droit de jouer. Un réveil sans réponse ne laisse pas les sons s'empiler.
  reveiller: function () {
    var c = Son.ctx; if (!c || Son.coupe) return false; if (c.state === 'running') { Son.dernier = Date.now(); return true; }
    if (!Son.dort || c.state !== 'suspended') return false; var t = Date.now(); if (Son.dort > 1) return t - Son.dort < 400;
    Son.dort = t; Son.session('playback'); Son.dernier = t; c.resume().then(function () { Son.dort = 0; Son.dernier = Date.now(); }, function () { Son.dort = 1; }); return true;
  },
  // Sans rien à jouer depuis 6 secondes, le son s'endort : le téléphone ne se croit plus en lecture, et rend la main à la musique des autres applications.
  veiller: function () {
    var c = Son.ctx; if (!c || c.state !== 'running' || location.pathname === '/tv' || Micro.attend || Micro.flux || Voix.source || Musique.joue() || Date.now() - Son.dernier < 6000) return;
    Son.dort = 1; c.suspend().then(function () { if (Son.dort !== 1) return; if (Date.now() - Son.dernier < 2000) Son.reveiller(); else Son.session('auto'); });
  },
  ouvrir: function (muet) {
    if (!Son.debloquer(!!Micro.flux)) return; Son.actif = !Son.coupe;
    if (!Son.sortie) { Son.sortie = Son.ctx.createDynamicsCompressor(); Son.emettre(Son.sortie); }
    if (!muet) Son.jouer([[440, 0], [660, 0.1]]);
  },
  // Le seul chemin vers le haut-parleur, avec un témoin : le micro sait ainsi tout ce que ce téléphone joue, cris et vibrations d'iPhone compris (effets.js).
  emettre: function (n) { var c = Son.ctx, p = Son.porte, t; if (n && p) return void n.connect(p); if (p) p.disconnect(); else p = Son.porte = c.createGain(); if (n) n.connect(p); if (Son.plafond) { t = Son.toit(c); p.connect(t); p = t; } p.connect(c.destination); p.connect(Son.temoin = Son.temoin || c.createGain()); },
  // Un jeu qui empile les bruits demande un plafond pour tout l'écran, et le rend en partant. Un compresseur laisse passer les attaques ; celui-ci ne touche à rien sous 0,6, arrondit au-dessus, et ne dépasse jamais 0,8.
  plafonner: function (oui) { Son.plafond = !!oui; if (Son.porte) Son.emettre(); },
  toit: function (c) { var w = c.createWaveShaper(), l = new Float32Array(2049), i, x, a; for (i = 0; i < 2049; i++) { x = i / 1024 - 1; a = Math.abs(x); l[i] = a <= 0.6 ? x : (x < 0 ? -1 : 1) * (0.6 + 0.25 * (1 - Math.exp(-(a - 0.6) / 0.25))); } w.curve = l; return w; },
  note: function (f, t, duree, volume, forme, vers) {
    var o = Son.ctx.createOscillator(), g = Son.ctx.createGain();
    o.type = forme || 'triangle'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(volume, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + duree);
    o.connect(g); g.connect(vers || Son.sortie); o.start(t); o.stop(t + duree + 0.02); return o;
  },
  jouer: function (notes, forme) { if (Son.actif && Son.reveiller()) notes.forEach(function (n) { Son.note(n[0], Son.ctx.currentTime + n[1], n[2] || 0.28, 0.16, forme); }); },
  souffle: function (duree, grave, volume) { // bruit filtré : grondements, vent, explosion
    if (!Son.actif || !Son.reveiller()) return;
    var c = Son.ctx, n = Math.floor(c.sampleRate * duree), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), i, x = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    x.buffer = b; f.type = 'lowpass'; f.frequency.value = grave; g.gain.value = volume || 0.6; x.connect(f); f.connect(g); g.connect(Son.sortie); x.start();
  } };

if (location.pathname === '/') try { Son.coupe = !!localStorage.getItem('laip-muet'); } catch (e) { /* navigation privée */ }
// La voix de la Bête lit les textes. Le PC la fabrique (voir lib/voix.js) ; à défaut, on prend la synthèse vocale du navigateur.
var Voix = { pc: false, n: 0, source: null, stop: null, reglage: { timbre: 1, debit: 1 },
  possible: function () { return Voix.pc || 'speechSynthesis' in window; },
  choisir: function () { var v = speechSynthesis.getVoices().filter(function (x) { return /^fr/i.test(x.lang); }); return v.filter(function (x) { return x.localService; })[0] || v[0] || null; },
  // Le texte est lu phrase par phrase : la première arrive vite, les suivantes se préparent pendant qu'elle est dite.
  // choix : une autre voix que celle de la partie ; fini(ok) : appelée quand c'est dit, ou quand ça n'a pas marché.
  dire: function (texte, grave, choix, fini) {
    Voix.taire(); if (!Voix.possible() || !Son.actif || !texte) { if (fini) fini(false); return; }
    var t = String(texte).replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F«»]/gu, ' ').replace(/×/g, ' fois ').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim(), n = Voix.n, o = choix || Voix.reglage; if (!t) return;
    if (!Voix.pc) return Voix.navigateur(t, grave, fini);
    var phrases = [], sons = [], stop = Voix.stop = window.AbortController ? new AbortController() : null;
    t.slice(0, 1400).replace(/([.!?…:]) /g, '$1\n').split('\n').forEach(function (p) { var d = phrases.length - 1; if (d >= 0 && (phrases[d].length < 28 || p.length < 14 || /[:…]$/.test(phrases[d]) && phrases[d].length + p.length < 110) && phrases[d].length + p.length < 220) phrases[d] += ' ' + p; else phrases.push(p); });
    function charger(i) {
      if (i >= phrases.length || sons[i]) return sons[i]; var u = '/api/voix?g=' + (grave ? 1 : 0) + '&v=' + o.timbre + '&d=' + o.debit + '&t=' + encodeURIComponent(phrases[i]);
      sons[i] = fetch(u, stop ? { signal: stop.signal } : {}).then(function (r) { if (!r.ok) throw new Error('voix'); return r.arrayBuffer(); }).then(function (b) { return new Promise(function (oui, non) { Son.ctx.decodeAudioData(b, oui, non); }); });
      sons[i].catch(function () { /* traité au moment de le jouer */ }); return sons[i];
    }
    (function suite(i) {
      if (n !== Voix.n) return; if (i >= phrases.length) { Voix.source = null; Musique.baisser(false); if (fini) fini(true); return; }
      charger(i).then(function (son) {
        if (n !== Voix.n) return; charger(i + 1); // on est peut-être déjà passé à la suite de la partie
        Son.reveiller(); var s = Son.ctx.createBufferSource(), g = Son.ctx.createGain(); g.gain.value = 1.5; s.buffer = son; s.connect(g); g.connect(Son.sortie); Voix.source = s; Musique.baisser(true);
        s.onended = function () { suite(i + 1); }; s.start();
      }).catch(function () { if (n === Voix.n) Voix.navigateur(phrases.slice(i).join(' '), grave, fini); });
    })(0);
  },
  navigateur: function (t, grave, fini) {
    if (!('speechSynthesis' in window)) { if (fini) fini(false); return; }
    var u = new SpeechSynthesisUtterance(t), v = Voix.choisir();
    u.lang = 'fr-FR'; if (v) u.voice = v; u.pitch = grave ? 0.45 : 0.95; u.rate = (grave ? 0.88 : 0.95) * Voix.reglage.debit;
    u.onstart = function () { Musique.baisser(true); }; u.onend = u.onerror = function () { if (!speechSynthesis.pending) Musique.baisser(false); if (fini) { fini(true); fini = null; } };
    speechSynthesis.speak(u);
  },
  taire: function () { Voix.n++; if (Voix.stop) { Voix.stop.abort(); Voix.stop = null; } if (Voix.source) { var s = Voix.source; Voix.source = null; try { s.stop(); } catch (e) { /* déjà fini */ } } if ('speechSynthesis' in window) speechSynthesis.cancel(); Musique.baisser(false); } };

// Ce que l'écran doit jouer et lire à chaque moment de la partie. Sert à la télé, ou au téléphone de l'hôte s'il n'y a pas de télé.
var Ambiance = { cle: null,
  suivre: function (s) {
    var h = s && s.humeur ? s.humeur : !s || s.phase === 'attente' ? 'attente' : s.phase === 'fin' ? 'fin' : ['mutation', 'regle', 'evenement'].indexOf(s.phase) >= 0 ? 'bete' : ['depart', 'defi', 'manche'].indexOf(s.phase) >= 0 ? 'defi' : 'plateau';
    if (s && s.defi && s.phase === 'defi' && (s.defi.fam === 'voix' || s.defi.fam === 'ballon')) h = null; // le micro n'entendrait que la musique
    if (h === 'silence') h = null; // le jeu fait lui-même toute la musique (Fausse Note)
    if (s) Musique.volume(s.options.volume);
    Musique.jouer(s && (!s.options.musique || s.pause) ? null : h, s ? s.options.style : null);
    if (!s) return; if (s.options.debit) Voix.reglage = { timbre: s.options.timbre, debit: s.options.debit };
    // Un petit « pop » chaque fois qu'un joueur a répondu.
    var n = s.joueurs.filter(function (j) { return j.repondu; }).length; if (s.phase === 'defi' && n > (Ambiance.reponses || 0)) Son.jouer([[620 + n * 70, 0, 0.09], [930 + n * 70, 0.05, 0.1]]); Ambiance.reponses = s.phase === 'defi' ? n : 0;
    if (s.pause) { if (!Ambiance.figee) { Ambiance.figee = true; Voix.taire(); } return; }
    var k = s.id + s.cle; if (Ambiance.figee) { Ambiance.figee = false; if (k === Ambiance.cle && s.options.voix) Ambiance.lire(s); } // on relit après la pause
    if (k === Ambiance.cle) return; Ambiance.cle = k;
    Ambiance.bruiter(s); if (s.options.voix) Ambiance.lire(s); else Voix.taire();
  },
  lire: function (s) {
    if (typeof s.lecture === 'string') return s.lecture ? Voix.dire(s.lecture) : Voix.taire();
    var d = s.defi, p = d && d.public, nom = function (id) { var j = s.joueurs.filter(function (x) { return x.id === id; })[0]; return j ? j.nom : ''; }, noms = function (l) { return l.map(nom).join(' et '); };
    function trinquer(s) { var l = s.verres.filter(function (v) { return v.boit; }); return l.length ? '. ' + l.map(function (v) { return nom(v.id) + ' boit ' + v.texte; }).join(', ') + '.' : ''; }
    if (s.phase === 'tour') return Voix.dire(s.parole, true);
    if (s.phase === 'de' && !Voix.source) return Voix.taire(); // la phrase n'est pas encore prête : dite maintenant, elle nommerait le joueur d'avant
    if (s.phase === 'depart' || s.phase === 'retour') return Voix.taire();
    if (s.phase === 'intro') return Voix.dire((d.piege ? 'Dans les griffes de la Bête ! ' : '') + d.nom + '. ' + ({ solo: 'Défi solo pour ' + noms(d.participants) + '. ', duel: 'Duel entre ' + noms(d.participants) + '. ', equipes: 'Défi en équipes. ', collectif: 'Défi collectif. ' }[d.format] || '') + d.consigne + (d.piege ? ' ' + d.enjeu : ''));
    if (s.phase === 'defi' && (d.fam === 'voix' || d.fam === 'ballon')) return Voix.taire(); // le micro doit n'entendre que le joueur
    if (s.phase === 'defi') {
      var t = p.question || (d.fam === 'gage' ? 'Gage pour ' + nom(p.victime) + '. ' + p.gage : d.fam === 'dessin' ? (p.etape === 'vote' ? 'Quel est le meilleur dessin ?' : 'Dessinez : ' + p.mot) : d.fam === 'couleur' ? 'Trouvez du ' + p.nom + ' !' : d.fam === 'imposteur' ? (p.etape === 'vote' ? 'Qui est l’imposteur ?' : 'Chacun son tour, un seul mot.') : d.fam === 'boussole' ? 'Tournez de ' + p.cible + ' degrés.' : d.fam === 'chrono' ? 'Arrêtez à ' + p.cible + ' secondes.' : '');
      if (d.direct) t = d.nom + '. ' + d.consigne + ' ' + (d.fam === 'prefere' ? p.a + ', ou ' + p.b + ' ?' : t);
      return t ? Voix.dire(t) : null;
    }
    if (s.phase === 'manche' || s.phase === 'resultat') return Voix.dire(s.resultat.titre + (s.phase === 'manche' ? '. Manche suivante.' : trinquer(s)));
    if (s.phase === 'evenement') return Voix.dire(s.evt.nom + '. ' + s.evt.texte + trinquer(s), true);
    if (s.phase === 'mutation') return Voix.dire(s.mutation.observation + ' Votez. ' + s.mutation.choix.map(function (r, i) { return 'Règle ' + (i ? 'B' : 'A') + ', ' + r.nom + '. ' + r.texte; }).join(' '), true);
    if (s.phase === 'regle') return Voix.dire('Nouvelle règle. ' + s.nouvelle.regle.nom + '. ' + s.nouvelle.regle.texte, true);
    if (s.phase === 'fin') return Voix.dire(s.classement.filter(function (c) { return c.place === 1; }).map(function (c) { return c.nom; }).join(' et ') + ' remporte la partie !', true);
  },
  bruiter: function (s) { // les cris et les vibrations sont ailleurs, sur chaque écran : Effets.ressentir
    if (s.phase === 'tour' && s.attaques && s.attaques.length) Son.jouer([[240, 0.5, 0.1], [130, 0.6, 0.35]], 'sawtooth');
    if (s.phase === 'de') { [0, 0.07, 0.15, 0.24, 0.36, 0.5].forEach(function (t) { Son.jouer([[900 + Math.random() * 500, t, 0.05]], 'square'); }); Son.jouer([[s.lance.deplacement < 0 ? 180 : 780, 0.75]]); }
    if (s.phase === 'intro') Son.jouer([[523, 0], [659, 0.12], [784, 0.24]]);
    if (s.phase === 'mutation' || s.phase === 'evenement') { Son.souffle(1.4, 240, 0.9); Son.jouer([[110, 0, 0.5], [98, 0.3, 0.5], [73, 0.6, 0.9]], 'sawtooth'); }
    if (s.phase === 'resultat') { if (s.defi && s.defi.fam === 'bombe') { if (!Effets.niveau) Son.souffle(1.6, 700, 1.2); } else Son.jouer([[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32, 0.5]]); }
    if (s.phase === 'manche') Son.jouer([[659, 0], [784, 0.12]]);
    if (s.phase === 'retour') { Son.souffle(0.7, 900, 0.4); Son.jouer([[392, 0.1], [523, 0.22], [659, 0.34]]); }
    if (s.verres.length) Son.jouer([[1568, 0.7, 0.4], [2093, 0.76, 0.6]]); // deux verres qui se touchent
    if (s.phase === 'fin') Son.jouer([[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45, 0.9], [1319, 0.6, 1.2]]);
  } };

setInterval(function () { Son.veiller(); }, 1500);

// Sur iPhone, secouer un téléphone où l'on a écrit son nom ouvre « Annuler la saisie » par-dessus le jeu, même quand le champ n'est plus là.
// Le moteur de Safari oublie ce qui a été tapé dès qu'un cadre quitte la page : au premier mouvement qui suit la frappe, on en pose un, vide, et on le retire.
var Saisie = { faite: true, oublier: function () {
  if (/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) return; Saisie.faite = false;
  var f = document.createElement('iframe'); f.hidden = true; document.body.appendChild(f); f.remove();
} };
// L'écran reste allumé : on joue souvent sans toucher son téléphone. Sur iPhone, une page n'y a droit qu'après un vrai toucher, et garde ce droit ensuite :
// au chargement, Safari refuse sans rien dire. On demande donc de nouveau à chaque toucher, tant que l'écran n'est pas retenu.
var Eveil = { verrou: null, attend: false, garder: function () {
  if (!navigator.wakeLock || document.hidden || Eveil.attend || Eveil.verrou && !Eveil.verrou.released) return;
  Eveil.attend = true; navigator.wakeLock.request('screen').then(function (v) { Eveil.verrou = v; Eveil.attend = false; }, function () { Eveil.attend = false; });
} };
// Capteurs de mouvement : seulement en HTTPS, et sur iPhone après un accord explicite.
var Capteurs = {
  // L'angle du téléphone en degrés, négatif penché à gauche, qu'il soit tenu droit ou presque à plat. null sans capteur.
  penche: function () {
    if (!Capteurs.actif || !Capteurs.incline) return null; var r = Math.PI / 180, b = Capteurs.beta * r, c = (Capteurs.gamma || 0) * r, x = Math.cos(b) * Math.sin(c), droit = Math.sqrt(x * x + Math.sin(b) * Math.sin(b)), a = Math.asin(Math.max(-1, Math.min(1, x))) / r, a2, k;
    // Entre le téléphone à plat et le téléphone droit, on passe d'une mesure à l'autre en douceur : un saut ici ferait un écart d'un coup.
    k = Capteurs.roulis === null ? 0 : Math.max(0, Math.min(1, (droit - 0.35) / 0.35)); k = k * k * (3 - 2 * k); if (k) { a2 = ((Capteurs.roulis + 180) % 360 + 360) % 360 - 180; if (Math.abs(a2) > 90) a2 -= a2 > 0 ? 180 : -180; a += (a2 - a) * k; } return a;
  },
  actif: false, beta: 0, gamma: 0, secousse: null, leve: null, tourne: 0, volant: null, roulis: null, agite: 0, remueA: 0,
  possible: function () { return window.isSecureContext && 'DeviceMotionEvent' in window; },
  // Android ne demande rien au joueur : sur une page sécurisée, les capteurs s'ouvrent d'eux-mêmes. L'iPhone, lui, veut un doigt.
  // Depuis Chrome 151, Android a aussi requestPermission, donc sa présence ne désigne plus un iPhone ; un réglage futur pourra vouloir un doigt : muet() le voit, et un bouton le demande.
  android: function () { return /Android/.test(navigator.userAgent); },
  libre: function () { return Capteurs.possible() && Capteurs.android(); },
  // Ouverts depuis plus de deux secondes, et toujours rien : le navigateur les bloque, ou le téléphone n'en a pas.
  muet: function () { return !!Capteurs.branche && !Capteurs.actif && !document.hidden && Date.now() - Capteurs.brancheA > 2500; },
  // bloque : le navigateur le dit lui-même (un réglage de sites, pas un choix fait dans LAIP), sans attendre ni toucher. Alors on montre le chemin du réglage.
  bloque: false, sansGestes: function () { return !Capteurs.actif && (Capteurs.bloque || Capteurs.muet()); },
  pourquoi: function () {
    var u = navigator.userAgent || '', autre = navigator.brave || /SamsungBrowser|Firefox|OPR|EdgA|DuckDuckGo/.test(u);
    return (Capteurs.bloque ? 'Ton navigateur bloque les capteurs de mouvement de LAIP. ' : 'Ton téléphone n’envoie aucun mouvement. ') + (autre ? 'Le plus simple : ouvre LAIP dans Chrome. ' : 'Dans Chrome : ⋮, Paramètres, Paramètres des sites, Capteurs de mouvement, autorise-les, puis recharge cette page. ') + 'En attendant, tu joues au doigt.';
  },
  // Ce que le navigateur a répondu, puis, si rien n'arrive, un mot dans le journal du PC : on saura quel navigateur et pourquoi.
  // Un téléphone muet s'en souvient, même onglet fermé : sa première mesure suivante se note aussi, et l'on sait qu'il est réparé.
  silence: function (v) { try { var avant = localStorage.getItem('laip-muet'); if (v) localStorage.setItem('laip-muet', '1'); else localStorage.removeItem('laip-muet'); return !!avant; } catch (e) { return false; } },
  enqueter: function () {
    if (!Capteurs.android()) return; var dit = [];
    if (navigator.permissions) ['accelerometer', 'gyroscope'].forEach(function (q) { navigator.permissions.query({ name: q }).then(function (r) { dit.push(q + ' ' + r.state); if (r.state === 'denied') Capteurs.bloque = true; }).catch(function () { /* ce navigateur ne connaît pas ce nom */ }); });
    setTimeout(function () { if (!Capteurs.sansGestes() || !window.LAIP_erreur) return; Capteurs.silence(true); LAIP_erreur('Aucun mouvement : ' + (dit.join(', ') || 'le navigateur ne dit pas pourquoi') + (Capteurs.demande ? ', demandé' : '')); }, 6000);
  },
  demander: function () {
    var D = window.DeviceMotionEvent, O = window.DeviceOrientationEvent;
    var p = D && D.requestPermission ? D.requestPermission() : Promise.resolve('granted'), android = Capteurs.android();
    // Certains Chrome répondent « prompt », ou échouent, alors que les mesures arrivent : sur Android, seul un vrai refus compte. Sans mesure, muet() le dira.
    if (android) p = p.catch(function () { return 'granted'; });
    return p.then(function (r) {
      Capteurs.demande = true; if (android) { Capteurs.bloque = r === 'denied'; if (Capteurs.bloque) throw new Error(Capteurs.pourquoi()); }
      if (!android && r !== 'granted') throw new Error('Accès refusé. Sur iPhone, recharge la page et accepte la demande.');
      return O && O.requestPermission ? O.requestPermission().catch(function () { return 'granted'; }) : 'granted';
    }).then(function () {
      Reprise.noter('mouvement', true); Capteurs.brancher();
    });
  },
  // Branché une seule fois ; de nouveau si rien n'arrivait avant l'accord du joueur.
  brancher: function () {
      var w = window; if (Capteurs.branche) { if (!Capteurs.actif) { Capteurs.brancheA = Date.now(); Capteurs.ecoutes.forEach(function (x) { w.removeEventListener(x[0], x[1]); w.addEventListener(x[0], x[1]); }); } return; }
      Capteurs.branche = true; Capteurs.brancheA = Date.now(); Capteurs.enqueter();
      window.addEventListener('input', function () { Saisie.faite = true; }, true);
      // Un téléphone serré dans la main pendant qu'on saute touche son écran tout seul : le son, la pause et le menu attendent qu'il se calme, comme tout ce qui porte la classe « calme ».
      window.addEventListener('click', function (e) { if (Date.now() - Capteurs.remueA < 1200 && e.target.closest && e.target.closest('.commandes, .croix, .calme')) { e.preventDefault(); e.stopPropagation(); } }, true);
      var lisse = 9.8, dernier = 0;
      function bouge(e) {
        var a = e.accelerationIncludingGravity; if (!a || a.x === null) return; if (Saisie.faite) Saisie.oublier();
        if (!Capteurs.actif) { Capteurs.actif = true; if (Capteurs.silence(false) && window.LAIP_erreur) LAIP_erreur('Pas une erreur : le mouvement marche, sur un téléphone muet jusque-là'); if (Capteurs.suivi) Capteurs.suivi(); } if (Pause.actif()) { Capteurs.vuA = 0; return; }
        var m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z), t = Date.now(), ecart = Math.abs(m - lisse), v = e.rotationRate;
        // Rotation du joueur sur lui-même : la vitesse du gyroscope projetée sur la verticale, donc juste quelle que soit l'inclinaison.
        // Les navigateurs donnent alpha, beta, gamma autour de x, y, z (Safari et Chrome), et non dans l'ordre décrit par de vieilles documentations.
        var g = Capteurs.pesanteur, p = g ? 0.06 : 1; g = Capteurs.pesanteur = g || [0, 0, 0]; g[0] += (a.x - g[0]) * p; g[1] += (a.y - g[1]) * p; g[2] += (a.z - g[2]) * p;
        var G = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]), la = e.timeStamp || t, dt = Math.min(0.1, Math.max(0, (la - (Capteurs.vuA || la)) / 1000)); Capteurs.vuA = la;
        if (v && v.alpha !== null && v.alpha !== undefined && G > 4) { Capteurs.tourne += (v.alpha * g[0] + v.beta * g[1] + v.gamma * g[2]) / G * dt; Capteurs.gyro = true; }
        // Un téléphone sans gyroscope peut ne jamais donner son inclinaison : la pesanteur suffit à la retrouver (seulement sur Android ; l'iPhone la compte à l'envers, et il a toujours un gyroscope).
        if (!Capteurs.oriente && Capteurs.android() && t - Capteurs.brancheA > 600 && G > 4) {
          Capteurs.beta = Math.atan2(g[1], (g[2] < 0 ? -1 : 1) * Math.sqrt(g[0] * g[0] + g[2] * g[2])) / Math.PI * 180; Capteurs.gamma = g[2] ? Math.atan(-g[0] / g[2]) / Math.PI * 180 : g[0] > 0 ? -90 : 90; Capteurs.incline = true;
        }
        // Angle du téléphone tenu comme un volant, tant qu'il n'est pas posé à plat.
        if (Math.sqrt(a.x * a.x + a.y * a.y) > 3) { Capteurs.volant = (Math.atan2(a.x, a.y) * 180 / Math.PI + 360) % 360; }
        // Le même angle, en continu et sans tremblement : le gyroscope donne le mouvement (gamma tourne dans le plan de l'écran),
        // la pesanteur corrige sa dérive tant que le téléphone n'est pas à plat. Positif quand on penche à droite.
        // Secoué plus fort que la pesanteur, le téléphone sent celle-ci à l'envers à chaque coup : l'angle dérivait de 60°. On prend alors la pesanteur moyenne, que les coups ne retournent pas. Au calme, rien ne change.
        var fort = Math.max(0, Math.min(1, (Capteurs.agite - 3) / 3)), px = a.x + (g[0] - a.x) * fort, py = a.y + (g[1] - a.y) * fort, plat = Math.sqrt(px * px + py * py), brut = -Math.atan2(px, py) * 180 / Math.PI, tenu = v && v.gamma !== null && v.gamma !== undefined && Capteurs.gyro;
        if (Capteurs.roulis === null) { if (plat > 3) { Capteurs.roulis = brut; Capteurs.poses = 1; } } else {
          if (tenu) Capteurs.roulis -= v.gamma * dt;
          if (plat > 3) { var d = (brut - Capteurs.roulis) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; Capteurs.poses++; Capteurs.roulis += d * Math.max(1 / Capteurs.poses, Math.min(1, plat / 9.8) * (tenu ? 0.04 : 0.2)); } // les premières mesures font une moyenne : le départ est juste
        }
        // La vivacité du téléphone, en m/s² : ce qui change vite, sans la pesanteur. Une main posée reste sous 0,5 ; elle retombe un quart de seconde après l'arrêt.
        var b = Capteurs.bas = Capteurs.bas || [a.x, a.y, a.z], q = 1 - Math.exp(-dt / 0.15), X = a.x - b[0], Y = a.y - b[1], Z = a.z - b[2]; b[0] += X * q; b[1] += Y * q; b[2] += Z * q; Capteurs.agite += (Math.sqrt(X * X + Y * Y + Z * Z) - Capteurs.agite) * (1 - Math.exp(-dt / 0.12));
        if (Capteurs.agite > 4) Capteurs.remueA = t; // il bouge pour de bon : on saute, on secoue
        // Un téléphone levé d'un coup : l'accélération vers le haut seule, donc dès le début du geste, et jamais à la retombée.
        var monte = (a.x * g[0] + a.y * g[1] + a.z * g[2]) / (G || 1) - G; if (monte < 2) Capteurs.pret = true; if (monte > 5 && Capteurs.pret && t - (Capteurs.leveA || 0) > 250) { Capteurs.pret = false; Capteurs.leveA = t; if (Capteurs.leve) Capteurs.leve(); }
        lisse += (m - lisse) * 0.08;
        Capteurs.force = Math.max(ecart, (Capteurs.force || 0) * 0.88); // la violence du geste en cours
        if (ecart > 9 && t - dernier > 85) { dernier = t; if (Capteurs.secousse) Capteurs.secousse(); }
      }
      function oriente(e) {
        // Sans gyroscope, la boussole du téléphone fait l'affaire.
        if (Pause.actif()) { Capteurs.cap = undefined; return; }
        if (!Capteurs.gyro && e.alpha !== null) { if (Capteurs.cap !== undefined) { var x = e.alpha - Capteurs.cap; if (x > 180) x -= 360; if (x < -180) x += 360; Capteurs.tourne += x; Capteurs.boussole = true; } Capteurs.cap = e.alpha; }
        if (e.beta !== null) { Capteurs.beta = e.beta; Capteurs.gamma = e.gamma; Capteurs.incline = Capteurs.oriente = true; } }
      Capteurs.ecoutes = [['devicemotion', bouge], ['deviceorientation', oriente]]; Capteurs.ecoutes.forEach(function (x) { w.addEventListener(x[0], x[1]); });
  } };

// Le coffre-fort au poignet. penche : l'écart avec un téléphone bien droit, en degrés, positif à droite (iPhone et Android comptent la pesanteur à l'envers l'un de l'autre, d'où les demi-tours).
function penche(roulis) { return roulis - Math.round(roulis / 180) * 180; }
// La vitesse de la molette, en degrés par seconde : rien jusqu'à 5° (une main n'est jamais parfaitement droite), 30 à 11°, 80 à 20°, 190 au plus. Sur le cran, elle accroche.
function allure(p, cran) { var u = Math.abs(p) - 5; return u <= 0 ? 0 : (p > 0 ? 1 : -1) * Math.min(190, 4.2 * u + 0.09 * u * u) * (cran ? 0.45 : 1); }

// La hauteur d'une voix en hertz, ou 0 si l'on n'entend pas une note tenue : souffle, bruit, silence. Le son est comparé à lui-même décalé d'un
// cran après l'autre (NSDF, méthode de McLeod) ; le premier décalage presque aussi bon que le meilleur est la période, ce qui évite l'octave en dessous.
function hauteurDe(son, frequence) {
  var k = Math.max(1, Math.round(frequence / 12000)), n = Math.floor(son.length / k), f = frequence / k, x = new Float32Array(n), i, j, t, moy = 0; for (i = 0; i < n; i++) { t = 0; for (j = 0; j < k; j++) t += son[i * k + j]; x[i] = t / k; moy += x[i] / n; }
  for (i = 0; i < n; i++) x[i] -= moy;
  var bas = Math.floor(f / 1000), haut = Math.min(Math.floor(n * 0.6), Math.ceil(f / 70)), r = new Float32Array(haut + 2), max = 0;
  for (t = bas - 1; t <= haut + 1; t++) { var a = 0, e = 1e-9; for (i = 0; i < n - t; i++) { a += x[i] * x[i + t]; e += x[i] * x[i] + x[i + t] * x[i + t]; } r[t] = 2 * a / e; }
  for (t = bas; t <= haut; t++) if (r[t] > r[t - 1] && r[t] >= r[t + 1] && r[t] > max) max = r[t];
  if (max < 0.6) return 0;
  for (t = bas; t <= haut; t++) if (r[t] > r[t - 1] && r[t] >= r[t + 1] && r[t] > max * 0.87) { var c = r[t - 1] - 2 * r[t] + r[t + 1]; return f / (t + (c ? (r[t - 1] - r[t + 1]) / (2 * c) : 0)); }
  return 0;
}

// La voix seule. Le haut-parleur d'un téléphone est à deux centimètres de son micro : à plein volume, un simple bip y revient aussi fort qu'un cri, et le téléphone crie tout seul.
// On sait ce qu'il joue ; on apprend quelle part en revient, et on la retire. Tout se compte en puissances, par tranches de 21 ms, de la plus vieille (il y a 340 ms) à la plus neuve. entendu : au micro ; sorti : ses propres sons.
// La part : ce que le micro entend, divisé par ce qui est sorti. Le retard de l'écho est inconnu (250 ms au plus), alors on prend le pire : la part n'est jamais trop petite. Une voix, elle, la ferait croire trop grande,
// et un long cri posé sur une musique finirait retiré avec elle : on garde donc la plus petite des quatre à huit dernières secondes. Une main qui découvre le haut-parleur est comprise dans le même temps.
function Retour() {
  var part = 1, avant = 1, age = 0, appris = 0; // au départ, le pire : tout revient
  return function (dt, entendu, sorti) {
    var n = sorti.length, m = Math.ceil(n / 4), sons = 0, bruits = 0, b, i, r;
    for (i = 0; i < m; i++) sons += sorti[i];
    for (r = 0; r <= n - m; r++) { for (b = i = 0; i < m; i++) b += entendu[r + i]; if (b > bruits) bruits = b; }
    if (sons > m * 3e-5) { part = Math.min(part, bruits / sons); appris += dt; }
    age += dt; if (age > 4 && appris > 0.5) { avant = part; part = 1.6; age = appris = 0; }
    return Math.max(0, entendu[n - 1] - 2 * Math.min(part, avant) * Math.max.apply(null, sorti));
  };
}

// Micro et caméra : tout est analysé sur le téléphone. Aucun son, aucune image ne part vers le PC.
// Sur iPhone, une page en mode « playback » (celui du son) n'a pas droit au micro : la demande échoue tout de suite, et un micro déjà ouvert se tait.
// La page passe donc en « play-and-record » avant de demander, et y reste tant que le micro sert.
var Micro = { flux: null, analyse: null, pleine: null, nette: null, attend: null, gain: 1, perdu: false, refuse: false, annule: false, garde: 0, sain: 0, essais: 0, essaiA: 0,
  possible: function () { return !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); },
  regler: function (type) { if (navigator.audioSession) try { navigator.audioSession.type = type || 'play-and-record'; } catch (e) { /* ancien iOS */ } },
  ouvrir: function () { return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); },
  // Un vrai non du joueur. L'iPhone (iOS 26) donne le même nom à une panne de son propre micro, « No AVAudioSessionCaptureDevice » : elle ne doit pas passer pour un choix.
  refus: function (e) { return !!e && e.name === 'NotAllowedError' && !Micro.panne(e); },
  PANNE: 'Cet iPhone a perdu son micro. Ferme complètement Safari, puis rouvre LAIP.',
  panne: function (e) { return !!e && /AVAudioSession|CaptureDevice/i.test(e.message || ''); },
  eteindre: function (f) { if (f) f.getTracks().forEach(function (t) { t.onended = null; t.stop(); }); },
  demander: function () {
    if (Micro.analyse && !Micro.perdu) { Reprise.noter('micro', true); return Promise.resolve(); } if (Micro.attend) { Micro.annule = false; return Micro.attend; }
    if (Micro.flux) Micro.fermer(); Micro.annule = false;
    var fini = function () { Micro.attend = null; }, rate = function () { fini(); Micro.lacher(); };
    Micro.regler(); // avant la demande, jamais après
    Micro.attend = Micro.ouvrir().catch(function (e) {
      if (!navigator.audioSession || Micro.refus(e)) throw e; // un vrai refus : on n'insiste pas
      Micro.regler('auto'); return Micro.ouvrir(); // dernier recours : laisser l'iPhone choisir son mode
    }).then(Micro.recevoir);
    Micro.attend.then(fini, rate); return Micro.attend;
  },
  recevoir: function (f) {
    Micro.attend = null; if (Micro.annule) { Micro.annule = false; Micro.eteindre(f); return Micro.lacher(); } // le jeu s'est fini pendant que le joueur répondait : on ne laisse pas un micro ouvert derrière lui
    if (Micro.analyse) { Micro.flux = f; Micro.brancher(f); Micro.perdu = false; return; } // rouvert en pleine partie
    Micro.flux = f; Micro.perdu = Micro.refuse = false; Micro.gain = 1; Reprise.noter('micro', true); Micro.regler(); Son.ouvrir(true); // le flux d'abord : Son.ouvrir ne touche plus au mode de l'iPhone
    var c = Son.ctx, muet = c.createGain(); muet.gain.value = 0;
    Micro.entree = c.createGain(); Micro.source = null; Micro.brancher(f); Micro.analyse = c.createAnalyser(); Micro.analyse.fftSize = 2048; Micro.tampon = new Uint8Array(2048);
    Micro.entree.connect(Micro.analyse); Micro.analyse.connect(muet); muet.connect(c.destination); // relié à la sortie, à volume nul : sinon certains Safari n'analysent rien
    Micro.muet = muet; Micro.pleine = Micro.nette = null; // voix les ouvre au premier appel
    Micro.guet = c.createAnalyser(); try { Micro.guet.fftSize = 32768; } catch (e) { /* vieux Safari : 2048 au plus */ } Micro.entree.connect(Micro.guet); Micro.guet.connect(muet);
    Micro.essais = 0; clearInterval(Micro.garde); Micro.garde = setInterval(Micro.veiller, 500);
  },
  // Un nouveau flux prend la place de l'ancien sans rien changer derrière : ce que le jeu a appris du bruit de la pièce reste bon.
  brancher: function (f) {
    if (Micro.source) Micro.source.disconnect(); Micro.source = Son.ctx.createMediaStreamSource(f); Micro.source.connect(Micro.entree); Micro.sain = Date.now();
    f.getTracks().forEach(function (t) { t.onended = function () { if (Micro.flux === f) { Micro.perdu = true; setTimeout(Micro.veiller, 200); } }; });
  },
  // Un appel, Siri, un écouteur qui se connecte ou une autre application font taire un micro en pleine partie, et l'iPhone ne le dit pas toujours : la piste se termine, devient muette, ou ne rend plus que des zéros.
  // Deux fois par seconde, tant qu'un jeu le garde ouvert, on vérifie qu'il entend, et on le rouvre tout seul, de moins en moins souvent si rien n'y fait.
  // Jamais après fermer(), ni page cachée, ni après un refus : l'iPhone redemanderait l'accord en boucle.
  veiller: function () {
    var f = Micro.flux, p = f && f.getAudioTracks ? f.getAudioTracks()[0] : null, c = Son.ctx, t = Date.now(), mort, fige, tait; if (!p || Micro.attend) return;
    if (document.hidden) { Micro.sain = t; return; } // une page cachée perd le micro, et le retrouve souvent toute seule
    if (c.state !== 'running') Micro.reveiller(); fige = c.state === 'running' && c.currentTime === Micro.instant; Micro.instant = c.currentTime;
    mort = p.readyState === 'ended'; tait = p.muted || fige || c.state === 'running' && Micro.vide();
    if (!mort && !tait) { Micro.sain = t; Micro.perdu = false; if (t - Micro.essaiA > 20000) Micro.essais = 0; return; }
    if (!mort && t - Micro.sain < (p.muted ? 1500 : 4000)) return;
    Micro.perdu = true; if (!Micro.refuse && Micro.essais < 12 && t - Micro.essaiA > Math.min(20000, 700 * Math.pow(2, Micro.essais))) Micro.rouvrir(fige);
  },
  // Même dans une pièce calme, un vrai micro rend un petit bruit. Des zéros partout depuis plus d'une demi-seconde, et cela pendant quatre secondes : il est coupé.
  vide: function () { var a = Micro.guet, x, i; if (!a.getFloatTimeDomainData) return false; x = Micro.fin && Micro.fin.length === a.fftSize ? Micro.fin : Micro.fin = new Float32Array(a.fftSize); a.getFloatTimeDomainData(x); for (i = 0; i < x.length; i++) if (x[i]) return false; return true; },
  rouvrir: function (fige) {
    function rien() { /* au prochain essai */ } var c = Son.ctx, p;
    Micro.essais++; Micro.essaiA = Date.now(); Micro.eteindre(Micro.flux); Micro.regler(); if (fige) c.suspend().then(function () { return c.resume(); }).catch(rien); // l'iPhone ne relance sa prise de son que si l'ancienne est bien arrêtée
    p = Micro.attend = Micro.ouvrir().then(Micro.recevoir); p.catch(function (e) { Micro.attend = null; if (Micro.refus(e)) Micro.refuse = true; }); return p;
  },
  reveiller: function () { var p; if (Date.now() - (Micro.relance || 0) < 500) return; Micro.relance = Date.now(); p = Son.ctx.resume(); if (p && p.catch) p.catch(function () { /* encore interrompu : au prochain tour */ }); },
  niveau: function () { return Micro.analyse ? Micro.echelle(Micro.puissance()) : 0; }, // 0 (silence) à 1 (très fort), sur une échelle proche de l'oreille
  echelle: function (p) { var db = 20 * Math.log(Math.sqrt(p) + 1e-5) / Math.LN10; return Math.max(0, Math.min(1, (db + 48) / 40 * Micro.gain)); },
  puissance: function () {
    if (Son.ctx.state !== 'running') Micro.reveiller();
    Micro.analyse.getByteTimeDomainData(Micro.tampon); return Micro.carres(Micro.tampon, 1024);
  },
  carres: function (l, de) { var t = 0, i, x; for (i = de; i < de + 1024; i++) { x = (l[i] - 128) / 128; t += x * x; } return t / 1024; },
  // De quoi réécouter les 340 dernières millisecondes, au micro et au haut-parleur. coupe : sans ce qui est plus grave que cette fréquence.
  oreille: function (coupe) {
    function poste(n) { var c = Son.ctx, a = c.createAnalyser(); try { a.fftSize = 16384; } catch (e) { /* vieux Safari : 2048 au plus */ } if (coupe) [-5.3, 2.3].forEach(function (q) { var f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = coupe; f.Q.value = q; n.connect(f); n = f; }); n.connect(a); a.connect(Micro.muet); return a; }
    return { entendu: poste(Micro.entree), sorti: poste(Son.temoin), retirer: Retour(), vu: 0 };
  },
  tranches: function (a) { var l = [], i, x = Micro.long && Micro.long.length === a.fftSize ? Micro.long : Micro.long = new Uint8Array(a.fftSize); a.getByteTimeDomainData(x); for (i = 0; i < x.length; i += 1024) l.push(Micro.carres(x, i)); return l; },
  // Comme niveau, sans ce que le téléphone joue lui-même (musique, bips, voix, cris, bruit des vibrations) : pour un jeu où l'on crie ou souffle pendant que le téléphone fait du bruit. À appeler à chaque image.
  // nette : sans les graves non plus. Les basses d'une fête et le vent d'un téléphone secoué passent pour un cri ; un vrai cri n'y perd rien. Pas pour un souffle : il n'est fait que de graves.
  voix: function (nette) {
    if (!Micro.analyse) return 0; var q = nette ? 'nette' : 'pleine', o = Micro[q] || (Micro[q] = Micro.oreille(nette ? 400 : 0)), t = performance.now(), dt = Math.min(0.2, (t - (o.vu || t)) / 1000), l; o.vu = t;
    Micro.puissance(); l = Micro.tranches(o.entendu); return Micro.echelle(o.retirer(dt, l, Micro.tranches(o.sorti))); // puissance remplit aussi le tampon de hauteur
  },
  // La hauteur de la voix entendue à l'instant, en hertz (0 sans note claire). À appeler juste après niveau ou voix, qui remplissent le tampon.
  hauteur: function () { if (!Micro.analyse) return 0; var x = new Float32Array(2048), i; for (i = 0; i < 2048; i++) x[i] = (Micro.tampon[i] - 128) / 128; return Math.round(hauteurDe(x, Son.ctx.sampleRate)); },
  fermer: function () { clearInterval(Micro.garde); Micro.garde = 0; if (Micro.attend) Micro.annule = true; Micro.eteindre(Micro.flux); if (Micro.pleine || Micro.nette) Son.temoin.disconnect(); Micro.flux = Micro.analyse = Micro.pleine = Micro.nette = null; Micro.lacher(); },
  lacher: function () { if (Son.coupe) Son.rendre(); else if (Son.ctx) Son.debloquer(); } }; // rend au son son mode habituel
var Camera = { flux: null,
  possible: Micro.possible,
  avant: false, // vrai : la caméra de devant, pour un jeu de l'atelier qui veut un visage
  demander: function () { if (Camera.flux && Camera.flux.active && Camera.cote === Camera.avant) { Reprise.noter('camera', true); return Promise.resolve(Camera.flux); } Camera.fermer(); Camera.cote = Camera.avant; return navigator.mediaDevices.getUserMedia({ video: { facingMode: Camera.avant ? 'user' : 'environment', width: { ideal: 640 } }, audio: false }).then(function (f) { Camera.flux = f; Reprise.noter('camera', true); return f; }); },
  fermer: function () { if (Camera.flux) Camera.flux.getTracks().forEach(function (t) { t.stop(); }); Camera.flux = null; } };
// Sur l'écran des explications : autoriser le micro, la caméra ou le mouvement, et vérifier que ça marche. Le jeu démarre ensuite en même temps pour tous.
// L'accord sert pour toutes les manches ; micro et caméra se coupent dès que le mini-jeu est fini (voir suivre).
var Essai = {
  monter: function (type, suite) { // suite : le nom du bouton qui lance le jeu
    var touche = '«\u00a0' + (suite || 'Prêt') + '\u00a0»', el = h('div.essai'), dit = h('p', {}, ''), vivant = true, boutons = h('div');
    function pas(f) { var pose = false; (function un() { var la = document.documentElement.contains(el); pose = pose || la; if (!vivant || pose && !la) return; f(); setTimeout(un, 50); })(); }
    function bouton(texte, faire) { remplir(boutons, h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; faire(); } }, texte)); }
    function refus(quoi) { return function (e) { if (type === 'mouvement' ? !Capteurs.bloque : Micro.refus(e)) Reprise.noter(type, false); if (e && e.name !== 'NotAllowedError' && window.LAIP_erreur) LAIP_erreur(quoi + ' : ' + e.name + ' ' + e.message + ', mode ' + ((navigator.audioSession || {}).type || 'inconnu')); dit.textContent = type === 'mouvement' && Capteurs.bloque ? Capteurs.pourquoi() : Micro.panne(e) ? Micro.PANNE : quoi + ' refusé' + (e && e.message && e.name !== 'NotAllowedError' ? ' (' + e.message + ')' : '') + '. Tu joueras au doigt.'; bouton('Réessayer', lancer); }; }
    function micro() {
      var n = h('i.niveau'), sommet = 0, entendu = 0, debut = Date.now(); remplir(boutons); remplir(el, h('div.tube.petit', {}, n), dit); dit.textContent = 'Fais « aaah » : la jauge doit monter.';
      pas(function () {
        var v = Micro.niveau(); n.style.height = v * 100 + '%'; sommet = Math.max(sommet * 0.998, v / Micro.gain);
        if (Micro.perdu) { vivant = false; return refus('Micro')(); }
        if (v > 0.3) entendu++;
        if (entendu > 8) { Micro.gain = Math.max(1, Math.min(2, 0.9 / sommet)); dit.textContent = '✓ Ton micro marche. Touche ' + touche + '.'; el.classList.add('ok'); } // une voix douce ou un micro faible atteint aussi le haut de la jauge
        else if (Date.now() - debut > 5000) dit.textContent = 'Je n’entends presque rien. Parle plus fort, ou découvre le micro. Au pire, tu joueras au doigt.';
      });
    }
    function camera(flux) { var v = h('video', { playsinline: true, muted: true, autoplay: true }); v.muted = true; v.srcObject = flux; v.play(); remplir(el, h('div.viseur.petit', {}, v), dit); dit.textContent = '✓ Ta caméra marche. Touche ' + touche + '.'; el.classList.add('ok'); }
    function mouvement() {
      var b = h('i.bille'); remplir(el, h('div.niveau-bulle', {}, b), dit); var vu = false; dit.textContent = 'Bouge un peu ton téléphone.';
      pas(function () { if (!vu && Capteurs.sansGestes()) { if (Capteurs.demande || Capteurs.bloque) dit.textContent = Capteurs.pourquoi(); else { vivant = false; dit.textContent = 'Ton téléphone attend ton accord.'; remplir(el, dit, boutons); return bouton('📳 Activer et essayer', lancer); } } if (Capteurs.actif && !vu) { vu = true; dit.textContent = '✓ Le mouvement marche.'; el.classList.add('ok'); } b.style.left = 50 + Math.max(-45, Math.min(45, Capteurs.gamma)) + '%'; b.style.top = 50 + Math.max(-45, Math.min(45, Capteurs.beta - 40)) + '%'; });
    }
    function lancer() {
      vivant = true;
      if (type === 'micro') Micro.demander().then(micro, refus('Micro')); else if (type === 'camera') Camera.demander().then(camera, refus('Appareil photo')); else Capteurs.demander().then(mouvement, refus('Mouvement'));
    }
    remplir(el, dit, boutons);
    if (type === 'mouvement') { if (Capteurs.branche && Reprise.dit.mouvement !== false) mouvement(); else if (Capteurs.possible() && 'ontouchstart' in window) { dit.textContent = 'Ce mini-jeu se joue mieux en bougeant le téléphone.'; bouton('📳 Activer et essayer', lancer); } else return null; return el; }
    var ok = Micro.possible();
    if (!ok) {
      dit.textContent = window.isSecureContext ? (type === 'micro' ? 'Ce téléphone ne donne pas son micro. Tu joueras au doigt.' : 'Ce téléphone ne donne pas sa caméra. Tu joueras de mémoire.') : (type === 'micro' ? 'Le micro ne marche que sur la page sécurisée. Ici, tu joueras au doigt.' : 'La caméra ne marche que sur la page sécurisée. Ici, tu joueras de mémoire.');
      if (!window.isSecureContext && Essai.securisee) remplir(boutons, h('a.principal', { href: Essai.securisee() }, 'Ouvrir la page sécurisée'));
    }
    else if (type === 'micro' && Micro.analyse) micro(); else if (type === 'camera' && Camera.flux) camera(Camera.flux);
    else if (Reprise.dit[type]) { dit.textContent = 'Déjà accordé : ' + (type === 'micro' ? 'il' : 'elle') + ' s’allumera quand tu toucheras ' + touche + '.'; bouton(type === 'micro' ? '🎙️ Essayer le micro' : '📷 Essayer la caméra', lancer); }
    else { dit.textContent = 'Autorise-' + (type === 'micro' ? 'le' : 'la') + ' maintenant : le jeu partira en même temps pour tout le monde.'; bouton(type === 'micro' ? '🎙️ Autoriser et essayer le micro' : '📷 Autoriser et essayer la caméra', lancer); }
    return el;
  },
  // Coupe le micro et la caméra dès qu'ils ne servent plus.
  suivre: function (s) {
    var d = s && s.defi, sert = d && d.joue && ['intro', 'depart', 'defi', 'manche'].indexOf(s.phase) >= 0 ? d.essai : s && s.cree && ['regles', 'cree'].indexOf(s.phase) >= 0 ? 'cree' : null, cree = sert === 'cree' ? s.cree.besoins || [] : null;
    if (!(cree ? cree.indexOf('micro') >= 0 : sert === 'micro' || !!s && s.micro) && Micro.flux) Micro.fermer(); if (!(cree ? cree.indexOf('camera') >= 0 : sert === 'camera' || !!s && s.camera) && Camera.flux) Camera.fermer(); if (!cree && !(s && s.camera)) Camera.avant = false;
  } };
// Une page rechargée en pleine partie (un message lu, un appel, la mémoire pleine) a perdu ce que le joueur avait accordé, gestes, micro ou caméra, et le jeu continue sans.
// Le téléphone qui se souvient de l'accord les rend tout seul ; sinon il faut un doigt, sur un seul bouton. Les besoins d'un jeu : une liste parmi 'mouvement', 'micro' et 'camera'.
var Reprise = {
  // Ce que le joueur a répondu dans cet onglet, même si la page se recharge. Vrai : accordé (chaque capteur le note en s'ouvrant). Faux : refusé, pour jouer au doigt. gain : le réglage du micro à sa voix.
  dit: {},
  noter: function (cle, v) { Reprise.dit[cle] = v; try { sessionStorage.setItem('laip-accords', JSON.stringify(Reprise.dit)); } catch (e) { /* navigation privée */ } },
  // Un accord qui n'engage que ce joueur-là, sa photo sur la télé par exemple : jamais celui qui prend le même téléphone après lui. null : il n'a pas encore répondu.
  promis: function (cle, id) { var x = Reprise.dit[cle]; return Array.isArray(x) && x[0] === id && typeof x[1] === 'boolean' ? x[1] : null; },
  QUOI: {
    mouvement: { nom: 'les gestes', signe: '📳', la: function () { return Capteurs.branche && (Capteurs.demande || Capteurs.bloque || !Capteurs.muet()); }, possible: Capteurs.possible, demander: Capteurs.demander },
    micro: { nom: 'le micro', signe: '🎙️', droit: 'microphone', la: function () { return Micro.attend || Micro.analyse && !Micro.perdu; }, possible: Micro.possible, demander: function () { return Micro.demander().then(function () { Micro.gain = Reprise.dit.gain || 1; }); } },
    camera: { nom: 'la caméra', signe: '📷', droit: 'camera', la: function () { return Camera.flux && Camera.flux.active; }, possible: Camera.possible, demander: Camera.demander } },
  // Ce qui manque, les gestes d'abord : l'iPhone n'en montre la demande que dans le clic lui-même. tout : même ce que le joueur a refusé.
  manque: function (besoins, tout) { return ['mouvement', 'micro', 'camera'].filter(function (q) { var x = Reprise.QUOI[q]; return besoins.indexOf(q) >= 0 && x.possible() && (Reprise.dit[q] === false ? !!tout : !x.la()); }); },
  // Le joueur préfère le doigt : un jeu ne se sert plus de ce qu'il ne veut pas, même déjà ouvert.
  laisser: function (besoins) { besoins.forEach(function (q) { if (Reprise.QUOI[q]) Reprise.noter(q, false); }); if (Reprise.dit.micro === false && Micro.flux) Micro.fermer(); if (Reprise.dit.camera === false && Camera.flux) Camera.fermer(); },
  nom: function (l) { return Reprise.QUOI[l[0]].signe + ' Activer ' + l.map(function (q) { return Reprise.QUOI[q].nom; }).join(', ').replace(/, ([^,]*)$/, ' et $1'); },
  // Le jeu en cours dit ce dont il a besoin par une fonction (null à la fin). Ce qui manque revient sans doigt si le téléphone le permet : tout de suite, puis à chaque retour sur la page.
  besoins: function () { return []; },
  suivre: function (besoins) { Reprise.besoins = besoins || function () { return []; }; Reprise.seule(); },
  seule: function () {
    function rien() { /* il faudra un doigt */ }
    Reprise.manque(Reprise.besoins()).forEach(function (q) {
      var x = Reprise.QUOI[q]; if (!x.droit) return x.demander().catch(rien); if (!navigator.permissions) return;
      navigator.permissions.query({ name: x.droit }).then(function (r) {
        if (r.state === 'denied') Reprise.noter(q, false); // bloqué dans le navigateur : un bouton n'y pourrait rien
        if (r.state === 'granted' && Reprise.manque(Reprise.besoins()).indexOf(q) >= 0) return x.demander();
      }).catch(rien);
    });
  },
  // Dans le clic. Ce qui était accordé à la partie d'avant revient sans question. Un refus se retient ; un micro pris par un appel n'en est pas un.
  demander: function (besoins, tout) {
    if (Micro.flux) Son.debloquer(true); if (Micro.analyse) Reprise.noter('gain', Micro.gain); var suite = null;
    Reprise.manque(besoins, tout).forEach(function (q) {
      var x = Reprise.QUOI[q]; function un() {
        return x.demander().catch(function (e) { if (q === 'mouvement' && Capteurs.bloque) return dire(Capteurs.pourquoi(), 8000); /* un réglage du navigateur, pas un choix : une fois corrigé, tout doit revenir */ if (q === 'mouvement' || e && e.name === 'NotFoundError' || Micro.refus(e)) Reprise.noter(q, false); else dire(Micro.panne(e) ? Micro.PANNE : 'Impossible d’ouvrir ' + x.nom + '. Une autre application s’en sert peut-être : réessaie dans un instant.', 5000); });
      }
      suite = suite ? suite.then(un) : un();
    });
    return suite || Promise.resolve();
  },
  // Le bouton ne se montre que s'il manque quelque chose au jeu en cours : appeler voir() quelques fois par seconde. fini() vient après la réponse du joueur.
  bouton: function (classe, fini) {
    var dit = '', depuis = Date.now(), b = h('button' + classe, { type: 'button', style: 'display:none', onclick: function () {
      b.disabled = true; b.textContent = 'Réponds «\u00a0Autoriser\u00a0»'; Reprise.demander(Reprise.besoins()).then(function () { b.disabled = false; dit = null; b.voir(); if (fini) fini(); });
    } });
    b.voir = function (cache) {
      if (b.disabled) return; var besoins = cache ? [] : Reprise.besoins(), l = Reprise.manque(besoins), t = Date.now(), k;
      if (besoins.indexOf('micro') >= 0 && Micro.analyse && !Micro.perdu && Son.ctx.state !== 'running') l.push('micro'); // ouvert, mais le navigateur le laisse endormi tant que personne n'a touché la page
      k = l.length ? Reprise.nom(l) : ''; if (!k) depuis = t; else if (t - depuis < 1200) return; // le temps de revenir tout seul
      if (k !== dit) { dit = k; b.textContent = k; b.style.display = k ? '' : 'none'; }
    }; return b;
  } };
try { Reprise.dit = JSON.parse(sessionStorage.getItem('laip-accords')) || {}; } catch (e) { /* navigation privée */ }
if (document.addEventListener) document.addEventListener('visibilitychange', function () { if (document.hidden) return; Micro.sain = Date.now(); Micro.essais = 0; Reprise.seule(); }); // un micro rendu muet par l'absence a une seconde et demie pour revenir seul
function teinteDe(r, g, b) { // [teinte 0-360, saturation 0-1, clarté 0-1]
  var M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, t = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [t * 60, M ? d / M : 0, M / 255];
}
function ecartAngle(a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }

// Télémétrie : ce que fait la main du joueur, une dizaine de fois par seconde, pour l'animer sur la télé.
// partage : l'épreuve se voit aussi sur les autres téléphones, donc on envoie même sans télé.
var Direct = { t: 0, partage: false, envoyer: function (v) {
  var t = Date.now(); if (t - Direct.t < 95 || Direct.occupe || !(Direct.tele || Direct.partage)) return; Direct.t = t; Direct.occupe = true;
  var fini = function () { Direct.occupe = false; };
  api('/api/action', { type: 'direct', v: v.map(function (x) { return Math.round(x * 1000) / 1000; }) }).then(fini, fini);
} };

// Trace un dessin (coordonnées de 0 à 300) dans un canevas.
function tracer(c, traits, part) {
  var g = c.getContext('2d'), k = c.width / 300, total = 0, vus = 0; g.clearRect(0, 0, c.width, c.height); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 5 * k;
  traits.forEach(function (t) { total += t.p.length; }); var but = part === undefined ? total : total * part;
  traits.forEach(function (t) {
    if (vus >= but) return; g.strokeStyle = ENCRES[t.c]; g.beginPath(); g.moveTo(t.p[0] * k, t.p[1] * k); if (t.p.length === 2) g.lineTo(t.p[0] * k + 0.1, t.p[1] * k);
    for (var i = 2; i < t.p.length && vus + i < but; i += 2) g.lineTo(t.p[i] * k, t.p[i + 1] * k); g.stroke(); vus += t.p.length;
  });
}
// Une feuille où dessiner au doigt, avec ses encres et son bouton Annuler. o.max : traits au plus ; o.points : nombres au plus ; o.encre : la seule permise ;
// o.miroir : chaque trait se dédouble ; o.aveugle : rien ne se voit ; o.change(n, plein) : à chaque trait posé. Rend { el, traits, fermer }.
function feuilleDessin(o) {
  var c = h('canvas.feuille-dessin', { width: 600, height: 600 }), traits = [], cours = null, encre = o.encre || 0, n = 0, ferme = false, couleurs = h('div.encres'), max = o.max || 78, points = o.points || 2380;
  function pt(e) { var r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top].map(function (x) { return Math.max(0, Math.min(300, Math.round(x / r.width * 300))); }); }
  function change() { tracer(c, o.aveugle ? [] : o.miroir ? traits.concat(refleter(traits)) : traits); if (o.change) o.change(n, traits.length >= max); }
  c.addEventListener('pointerdown', function (e) { e.preventDefault(); if (ferme || cours || n > points || traits.length >= max) return; c.setPointerCapture(e.pointerId); cours = { c: encre, p: pt(e) }; cours.doigt = e.pointerId; n += 2; traits.push(cours); change(); });
  c.addEventListener('pointermove', function (e) { if (!cours || ferme || e.pointerId !== cours.doigt || n > points) return; var q = pt(e), l = cours.p.length; if (Math.abs(q[0] - cours.p[l - 2]) + Math.abs(q[1] - cours.p[l - 1]) < 4) return; cours.p.push(q[0], q[1]); n += 2; change(); });
  ['pointerup', 'pointercancel'].forEach(function (x) { c.addEventListener(x, function (e) { if (cours && e.pointerId === cours.doigt) cours = null; }); });
  ENCRES.forEach(function (x, i) { if (o.encre !== undefined && o.encre !== i) return; couleurs.appendChild(h('button', { type: 'button', 'aria-label': 'Encre ' + (i + 1), 'aria-pressed': String(i === encre), style: 'background:' + x, onclick: function (e) { encre = i; [].forEach.call(couleurs.children, function (b) { b.setAttribute('aria-pressed', 'false'); }); e.currentTarget.setAttribute('aria-pressed', 'true'); } })); });
  couleurs.appendChild(h('button.annuler', { type: 'button', 'aria-label': 'Annuler le dernier trait', onclick: function () { if (ferme) return; var t = traits.pop(); cours = null; if (t) n -= t.p.length; change(); } }, '↶'));
  return { el: [c, couleurs], traits: function () { return traits.map(function (t) { return { c: t.c, p: t.p }; }); }, fermer: function (oui) { ferme = oui !== false; } };
}
function refleter(traits) { return traits.map(function (t) { return { c: t.c, p: t.p.map(function (v, i) { return i % 2 ? v : 300 - v; }) }; }); }
function toile(traits, taille) { var c = h('canvas.dessin', { width: taille || 300, height: taille || 300 }); tracer(c, traits); return c; }

// ---------- un doigt posé sur une commande ----------
// Un téléphone oublie parfois de dire qu'un doigt s'est levé : loupe de l'iPhone, notification, geste du système. La commande
// restait alors tenue par un doigt fantôme, et refusait tous les autres jusqu'à la pause. Ici, un nouveau doigt prend toujours la main,
// et un fantôme est relâché dès qu'on sait qu'il n'est plus là.
// o.tenu() : l'identifiant du doigt qui commande, ou null. o.pose(e) le prend, ou refuse. o.bouge(e). o.leve(e) : e est null si le doigt a disparu.
// o.sauf : ce qui, dans l'élément, garde ses propres appuis (les boutons les gardent toujours).
var Doigt = (function () {
  var suivis = [], dernier = null, poses = 0;
  function tous(f) { suivis.slice().forEach(function (s) { var d = s.o.tenu(); if (d !== null) f(s, d); }); }
  function perdre() { tous(function (s) { s.la = {}; s.o.leve(null); }); }
  function garder(s) { if (suivis.indexOf(s) < 0) { suivis = suivis.filter(function (x) { return x.e.isConnected || Date.now() - x.t < 60000; }); suivis.push(s); } s.t = Date.now(); }
  if (window.PointerEvent) {
    window.addEventListener('pointerdown', function (e) { dernier = e.pointerId; poses++; }, true);
    ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, function (e) { suivis.forEach(function (s) { delete s.la[e.pointerId]; }); tous(function (s, d) { if (d === e.pointerId) s.o.leve(e); }); }, true); });
    // Un seul doigt sur l'écran : c'est celui qui vient de se poser, les autres sont des fantômes. Plus aucun doigt : tous le sont.
    window.addEventListener('touchstart', function (e) { if (e.touches.length === 1) tous(function (s, d) { if (d !== dernier) { s.la = {}; s.o.leve(null); } }); }, { capture: true, passive: true });
    ['touchend', 'touchcancel'].forEach(function (n) { window.addEventListener(n, function (e) { if (e.touches.length) return; var p = poses; setTimeout(function () { if (p === poses) perdre(); }, 50); }, { capture: true, passive: true }); });
    window.addEventListener('blur', perdre); window.addEventListener('pagehide', perdre); document.addEventListener('visibilitychange', function () { if (document.hidden) perdre(); });
  }
  function suivre(e, o) {
    var s = { e: e, o: o, la: {}, t: 0 }; garder(s);
    function prendre(x) { o.pose(x); if (o.tenu() !== x.pointerId) return false; try { e.setPointerCapture(x.pointerId); } catch (y) { /* vieux navigateur, ou doigt simulé */ } return true; }
    e.addEventListener('pointerdown', function (x) {
      var b = x.target.closest && x.target.closest('button' + (o.sauf ? ', ' + o.sauf : '')); if (b && b !== e && e.contains(b)) return;
      garder(s); var d = o.tenu(); if (d !== null && d !== x.pointerId) o.leve(null); s.la[x.pointerId] = 1; if (prendre(x)) x.preventDefault();
    });
    e.addEventListener('pointermove', function (x) {
      var d = o.tenu(); if (d === null && o.bouge && s.la[x.pointerId] && x.buttons) { prendre(x); return; } // resté posé après une pause, ou après le passage d'un autre doigt : il reprend la main
      if (d === x.pointerId && o.bouge) o.bouge(x);
    }, { passive: false });
    e.addEventListener('lostpointercapture', function (x) { if (o.tenu() !== x.pointerId) return; try { e.setPointerCapture(x.pointerId); } catch (y) { delete s.la[x.pointerId]; o.leve(null); } });
    e.addEventListener('touchstart', function (x) { if (o.tenu() !== null && x.cancelable) x.preventDefault(); }, { passive: false }); // sans quoi un appui long ouvre la loupe de l'iPhone, qui interrompt le geste
    return e;
  }
  return { suivre: suivre };
})();
