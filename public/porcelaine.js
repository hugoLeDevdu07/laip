// Porcelaine, côté écrans : une manette qui change à chaque épreuve, et le paravent de la télé. La 3D est dans porcelaine-dessin.js.
var Modules = window.Modules || {};
Modules.porcelaine = (function () {
  var D = PorcelaineDessin, P = PorcelainePiste;
  // Chaque épreuve : son nom, le geste avec les capteurs, le geste au doigt, et deux mots pour la télé.
  var JEU = {
    pendules: ['Le bal des boules', 'Secoue pour avancer, arrête pour attendre. Tape pour sauter.', 'Glisse le doigt de haut en bas, sans t’arrêter, pour courir. SAUTE par-dessus les trous et les rouleaux.', 'Secouez, tapez pour sauter'],
    tapis: ['Les tapis roulants', 'Secoue pour avancer. Le tapis rouge te recule, le vert t’emporte. Tape pour sauter.', 'Glisse le doigt de haut en bas pour courir. Le tapis rouge te recule, le vert t’emporte. SAUTE par-dessus le vide.', 'Secouez : rouge recule, vert emporte'],
    bols: ['Le carillon', 'Tape à gauche ou à droite, juste quand l’anneau se referme.', '', 'Tapez quand l’anneau se ferme'],
    fil: ['Le fil d’or', 'Penche pour rester droit. Garde le doigt sur COURS pour aller plus vite, si tu oses.', 'Glisse le doigt pour rester droit. Garde l’autre sur COURS, si tu oses.', 'Penchez pour rester droits'],
    glisse: ['La coulée', 'Penche pour diriger. Les portes d’or accélèrent, les vases cassent.', 'Glisse le doigt pour diriger. Les portes d’or accélèrent, les vases cassent.', 'Penchez, visez les portes d’or'],
    voile: ['La mer de thé', 'Souffle dans la voile, reprends ton souffle, et penche pour éviter les sucres.', 'Garde le doigt posé pour souffler, glisse-le pour diriger.', 'Soufflez, puis penchez'],
    valse: ['La tasse folle', 'Tourne vraiment sur toi-même, dans le sens de la flèche.', 'Fais tourner ton doigt en rond, dans le sens de la flèche.', 'Tournez sur vous-mêmes'],
    bulle: ['La bulle', 'Chante pour monter, tais-toi pour descendre. Vise le milieu des anneaux.', 'Garde le doigt posé pour monter, lâche pour descendre.', 'Chantez pour monter'],
    dragon: ['Le dragon dort', 'Secoue pour avancer. Il ouvre l’œil ? Plus un geste.', 'Glisse le doigt de haut en bas pour avancer. Il ouvre l’œil ? Plus un geste.', 'Secouez, figez-vous s’il regarde'],
  };
  var CASSE = { boule: 'Boule en plein dos', trou: 'Dans le vide', rouleau: 'Roulé', tampon: 'Tamponné', fil: 'Le fil est haut', vase: 'Aïe, le vase', dragon: 'Il t’a vu', pique: 'La bulle a éclaté' };
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function virgule(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
  function chrono(t) { var m = Math.floor(t / 60), s = Math.floor(t % 60); return (m ? m + ' min ' + (s < 10 ? '0' : '') : '') + s + ',' + Math.floor(t * 10 % 10) + ' s'; }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function vif(s) { return ['decompte', 'jeu', 'arret'].indexOf(s.phase) >= 0; }
  function ieme(p) { return p === 1 ? '1er' : p + 'e'; }
  // Le rang en direct : les arrivés selon leur temps, puis les autres selon le chemin fait.
  function placeDe(T, i) { var a = T.j[i]; return 1 + T.j.filter(function (b) { return a[13] ? b[13] && b[13] < a[13] : b[13] || b[0] > a[0]; }).length; }
  var pistes = {}; function piste(M) { var k = M.graine + '.' + M.epreuves.length + M.cle; if (pistes.k !== k) pistes = { k: k, C: P.parcours(M.graine, M.epreuves) }; return pistes.C; }
  function veilleur(lire) { // en pleine course, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- les pictogrammes, au trait, comme peints au pinceau ----------
  var TEL = '<rect x="36" y="22" width="28" height="50" rx="6"/><path d="M46 66h8"/>', PICTO = {
    pendules: '<g class="po-an-secoue">' + TEL + '</g><path d="M24 34l-7 5 7 6M76 34l7 5-7 6"/><path class="or" d="M28 84q22-20 44 0"/>', dragon: '<path d="M10 40q40-34 80 0q-40 34-80 0z"/><circle class="or" cx="50" cy="40" r="13"/><path d="M50 30v20M30 78h40"/>', bols: '<path d="M10 52h32q-2 22-16 22t-16-22zM58 52h32q-2 22-16 22t-16-22z"/><circle class="or" cx="26" cy="32" r="13"/><circle class="or" cx="26" cy="32" r="5"/>',
    fil: '<g class="po-an-penche">' + TEL + '</g><path class="or" d="M8 86h84"/><path d="M20 24q-8 10-4 24M80 24q8 10 4 24"/>', glisse: '<g class="po-an-penche">' + TEL + '</g><path class="or" d="M14 88a14 14 0 0 1 28 0M58 88a14 14 0 0 1 28 0"/>', voile: '<path d="M50 12v58M54 16q30 14 30 40H54z"/><path class="or" d="M6 26h24q8-1 6-9M6 38h32M6 50h22q8 1 6 9"/><path d="M18 72h66q-8 16-22 16H36q-12 0-18-16z"/>',
    valse: '<path d="M30 44h40q-2 26-20 26t-20-26zM70 48q12 0 8 10t-12 4"/><path class="or" d="M14 60a38 30 0 1 0 14-34"/><path class="or" d="M32 14l-6 13 14 3"/>', bulle: '<circle cx="50" cy="42" r="30"/><path d="M34 34q4-11 14-12"/><path class="or" d="M50 60V36M41 45l9-10 9 10"/><path d="M34 88q16 8 32 0"/>',
  };
  PICTO.tapis = '<path d="M22 58h56a11 11 0 0 1 0 22H22a11 11 0 0 1 0-22z"/><circle cx="22" cy="69" r="3"/><circle cx="50" cy="69" r="3"/><circle cx="78" cy="69" r="3"/><path class="or" d="M44 22L30 34l14 12M30 34h42"/>';
  PICTO.saut = '<path d="M14 76q36-78 72 0"/><path d="M74 64l12 13 6-17"/><path class="or" d="M6 88h24M70 88h24"/>';
  function picto(t, c) { var e = h('span.po-picto' + (c ? '.' + c : ''), { 'aria-hidden': 'true' }); e.innerHTML = '<svg viewBox="0 0 100 100">' + PICTO[t] + '</svg>'; return e; }

  // ---------- les bruits : une boîte à musique, de la vaisselle, un gong ----------
  var GAMME = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760], dernier = {};
  function bruiter(v, tele, moi) {
    var q = v[0], t = performance.now(), mien = tele || v[1] === moi; if (!mien && q !== 'arrive') return; function rare(ms) { if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
    if (q === 'bris' && (Son.actif || !tele) && rare(200)) Effets.cri('impact', 0.35); if (!Son.actif) return; var f = tele ? 0.6 : 1; void f;
    if (q === 'bris') { Son.souffle(0.28, 6500, 0.6); Son.jouer([[2637, 0, 0.05], [1976, 0.03, 0.06], [2349, 0.07, 0.05], [1568, 0.12, 0.1]], 'triangle'); } if (q === 'recolle') Son.jouer([[784, 0, 0.1], [1047, 0.07, 0.1], [1319, 0.14, 0.12], [2093, 0.21, 0.4]]); if (q === 'chute') Son.jouer([[880, 0, 0.12], [740, 0.1, 0.12], [587, 0.2, 0.12], [440, 0.3, 0.2]]); if (q === 'saut' && rare(90)) Son.jouer([[523, 0, 0.05], [880, 0.05, 0.1]], 'triangle');
    if (q === 'parfait' || q === 'bien') { var n = GAMME[(v[2] + (q === 'parfait' ? 2 : 0)) % GAMME.length]; Son.jouer(q === 'parfait' ? [[n, 0, 0.5], [n * 2, 0.02, 0.35]] : [[n, 0, 0.3]]); } if (q === 'faux' && rare(150)) Son.jouer([[233, 0, 0.12], [196, 0.08, 0.16]], 'triangle'); if (q === 'porte') { n = GAMME[Math.min(9, v[3] + 1)]; Son.jouer([[n, 0, 0.12], [n * 1.5, 0.06, 0.25]]); } if (q === 'rate' && rare(150)) Son.souffle(0.18, 900, 0.35);
    if (q === 'courant') { Son.souffle(0.6, 1600, 0.4); Son.jouer([[659, 0, 0.1], [988, 0.08, 0.25]]); } if (q === 'cogne') { Son.souffle(0.12, 1200, 0.6); Son.jouer([[180, 0, 0.14]], 'square'); } if (q === 'essouffle') Son.souffle(0.5, 600, 0.35); if (q === 'centre') Son.jouer([[1319, 0, 0.12], [1760, 0.08, 0.4]]); if (q === 'anneau' && rare(100)) Son.jouer([[1047, 0, 0.18]]); if (q === 'tour') Son.jouer([[880, 0, 0.1], [1175, 0.08, 0.1], [1568, 0.16, 0.3]]); if (q === 'papillon' && rare(300)) Son.souffle(0.3, 4500, 0.2);
    if (q === 'go') Son.jouer([[784, 0, 0.09], [1175, 0.08, 0.2]]); if (q === 'passe') Son.jouer([[659, 0, 0.1], [784, 0.08, 0.1], [1047, 0.16, 0.1], [1319, 0.24, 0.4]]); if (q === 'arrive' && (mien || rare(400))) { Son.jouer([[98, 0, 1.6], [147, 0.01, 1.4], [233, 0.02, 1]]); Son.souffle(1.2, 900, 0.4); }
  }

  // ---------- morceaux communs ----------
  // Le vrai geste est-il possible ici ? Secouer un écran que l'on regarde n'a pas de sens : on secoue devant la télé, on glisse le doigt sinon.
  function brut(T, ecran) { return T === 'pendules' || T === 'tapis' || T === 'dragon' ? Capteurs.possible() && !ecran : T === 'voile' || T === 'bulle' ? Micro.possible() : Capteurs.possible(); }
  function programme(M, tele, sc) { return h('ul.po-prog', {}, M.epreuves.map(function (e) { var J = JEU[e[0]]; return h('li', {}, picto(e[0]), h('div', {}, h('b', {}, J[0]), h('small', {}, tele ? J[3] + '.' : brut(e[0], sc) || !J[2] ? J[1] : J[2]))); })); }
  function resultats(s) { var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[a.id].place - L[b.id].place; }).map(function (j) { var l = L[j.id]; return h('li' + (l.ok ? '.gagne' : l.points ? '' : '.perd') + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.neutre ? '·' : l.place), jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.gain' + (l.points ? '.plus' : ''), {}, '+' + virgule(l.points), h('small', {}, 'total ' + virgule(j.pos)))); })); }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('span.gain', {}, virgule(c.pos) + (c.pos > 1 ? ' pts' : ' pt'))); }))); }
  function titre(s) { return s.total > 1 ? 'Course ' + s.manche + ' sur ' + s.total : 'La course'; }
  function double(f) { return f > 1 ? h('span.po-double', {}, 'compte double') : null; }
  // Le ruban du parcours : quatre épreuves, et tout le monde dessus.
  function Ruban() {
    var el = h('div.po-ruban', { 'aria-hidden': 'true' }), pions = {}, cle = '';
    return { el: el, maj: function (S, T, moi) {
      var M = S.monde; if (!M || !T) return; var C = piste(M), k = M.graine + M.figurines.join(); if (k !== cle) { cle = k; pions = {}; remplir(el, C.E.map(function (e) { return h('i', { style: 'left:' + e.d / C.fin * 100 + '%;width:' + (e.f - e.d) / C.fin * 100 + '%' }, picto(e.type)); })); M.figurines.forEach(function (id) { var j = joueurDe(S, id); if (!j) return; var p = h('span.po-pion' + (id === moi ? '.moi' : ''), { style: '--c:' + j.couleur }, j.emoji); pions[id] = p; el.appendChild(p); }); }
      M.figurines.forEach(function (id, i) { if (pions[id] && T.j[i]) pions[id].style.left = borne(T.j[i][0] / 100 / C.fin * 100, 0, 100) + '%'; });
    } };
  }

  // ---------- pencher et tourner ----------
  // L'angle du téléphone, de -1 (à gauche) à 1 (à droite), qu'il soit tenu droit ou presque à plat. Le zéro suit la main, réglé pendant qu'on lit la consigne, de 14 degrés au plus.
  var zero = 0; function regler() { var a = angle(); if (a !== null) zero += (borne(a, -14, 14) - zero) * 0.25; }
  function angle() {
    if (!Capteurs.actif || !Capteurs.incline) return null; var r = Math.PI / 180, b = Capteurs.beta * r, c = (Capteurs.gamma || 0) * r, x = Math.cos(b) * Math.sin(c), droit = Math.sqrt(x * x + Math.sin(b) * Math.sin(b)), a = Math.asin(borne(x, -1, 1)) / r, a2, k;
    // Entre le téléphone à plat et le téléphone droit, on passe d'une mesure à l'autre en douceur : un saut ici faisait tomber du fil.
    k = Capteurs.roulis === null ? 0 : P.doux((droit - 0.35) / 0.35); if (k) { a2 = ((Capteurs.roulis + 180) % 360 + 360) % 360 - 180; if (Math.abs(a2) > 90) a2 -= a2 > 0 ? 180 : -180; a += (a2 - a) * k; } return a;
  }
  function penchant(plein) { var a = angle(); if (a === null) return null; a -= zero; var u = borne((Math.abs(a) - 1.5) / plein, 0, 1); return (a < 0 ? -1 : 1) * u * (0.7 + 0.3 * u); }
  // Les degrés tournés vers la droite. iPhone et Android comptent la pesanteur à l'envers l'un de l'autre : l'inclinaison dit lequel des deux on tient.
  function cap() { var g = Capteurs.pesanteur, s = 1; if (Capteurs.gyro && g && Capteurs.incline) { var r = Math.PI / 180, b = Capteurs.beta * r, c = (Capteurs.gamma || 0) * r; if (-Math.cos(b) * Math.sin(c) * g[0] + Math.sin(b) * g[1] + Math.cos(b) * Math.cos(c) * g[2] < 0) s = -1; } return -s * Capteurs.tourne; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, T = null, C = null, sc = null, cle = null, vues = {}, plein = null, compte = null, annoncer = null, n = Date.now() % 1e9, ep = null, epCle = '', fond = 0.2, horloge = D.Horloge(), vivant = true, touches = {}, cible = 0;
    var bandeau = h('div.po-bandeau', { role: 'status' }), zone = h('div.po-zone'), rang = h('b.po-rang'), detail = h('small'), ruban = Ruban(), alerte = h('div.po-alerte'), pupitre = h('div.po-pupitre'), voile = h('div.po-voile'), reste = h('div.po-reste');
    var terrain = h('div.po-terrain', {}, zone, alerte, reste), el = h('main.po-tel', {}, h('div.po-tete', {}, h('div.po-moi', {}, rang, detail), ruban.el, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), terrain, pupitre, bandeau, voile);
    function toucher(e, f) { if (window.PointerEvent) e.addEventListener('pointerdown', function (x) { x.preventDefault(); x.stopPropagation(); f(x); }); else e.addEventListener('click', f); e.addEventListener('keydown', function (x) { if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); x.stopPropagation(); f(x); } }); return e; }
    // Un appui qui dure. f(vrai ou faux, l'événement) ; glisse(l'événement) pendant.
    function tenir(e, f, glisse) { var id = null; e.addEventListener('pointerdown', function (x) { if (id !== null) return; x.preventDefault(); x.stopPropagation(); id = x.pointerId; try { e.setPointerCapture(id); } catch (y) { /* vieux navigateur */ } f(true, x); }); e.addEventListener('pointermove', function (x) { if (x.pointerId === id && glisse) glisse(x); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (q) { e.addEventListener(q, function (x) { if (x.pointerId !== id) return; id = null; f(false, x); }); }); return e; }
    function rangMoi() { return S.monde ? S.monde.figurines.indexOf(moi.id) : -1; } function mien() { var i = rangMoi(); return T && i >= 0 ? T.j[i] : null; }
    function enJeu() { var m = mien(); return S.phase === 'jeu' && !S.pause && !!m && m[4] === 2; } function heure() { return horloge.lire(S.pause); }
    function compteur(q) { var k = 0, m = null; function part() { m = null; if (!k) return; var v = {}; v[q] = Math.min(4, k); k = 0; if (enJeu()) geste(v); m = setTimeout(part, 90); } return function (x) { k += x || 1; if (!m) part(); }; } // la première secousse part tout de suite, les suivantes par paquets

    // ----- une manette par épreuve : { el, tic (15 fois par seconde), dessiner (à chaque image), secouer, sauter, cote, appuyer } -----
    var A2 = {
      secouer: function (E, dragon) {
        var pas = compteur('k'), tel = Capteurs.actif && !sc, jauge = h('i'), mot = h('b', {}, tel ? 'SECOUE' : 'COURS'), y0 = 0, long = 0, petit = h('small'), etat = '', elan = 0, o = {};
        function coup() { if (!enJeu()) return; pas(); elan = Math.min(1, elan + 0.24); Effets.vibrer(10); }
        // Glisser de haut en bas sans lever le doigt : un trait de 90 pixels vaut une secousse. Taper marche aussi.
        var cours = tenir(h('button.po-pad.po-cours', { type: 'button' }, h('div.po-elan', {}, jauge), tel ? null : h('div.po-doigt', { 'aria-hidden': 'true' }, h('i')), mot, petit), function (v, e) { if (v) { y0 = e.clientY; long = 0; coup(); } }, function (e) { long += Math.abs(e.clientY - y0); y0 = e.clientY; for (; long >= 90; long -= 90) coup(); }), saute = dragon ? null : toucher(h('button.po-pad.po-saute', { type: 'button' }, picto('saut'), h('b', {}, 'SAUTE')), sauter);
        function sauter() { if (!enJeu()) return; geste({ j: 1 }); if (sc) sc.sauter(); Effets.vibrer('touche'); saute.classList.remove('part'); void saute.offsetWidth; saute.classList.add('part'); }
        o.el = h('div.po-duo' + (dragon ? '' : tel ? '.grand' : '.court'), {}, cours, saute); o.secouer = coup; o.sauter = saute ? sauter : null; petit.textContent = tel ? dragon ? '' : 'arrête-toi pour attendre' : 'de haut en bas, sans t’arrêter';
        o.dessiner = function (dt) { elan = Math.max(0, elan - dt * 0.75); jauge.style.transform = 'scaleX(' + elan.toFixed(2) + ')'; if (!dragon || !C) return; var t = heure(), w = P.oeil(C, t), k = t < w[0] ? '' : t < w[1] ? 'remue' : t < w[2] ? 'ouvert' : ''; if (k === etat) return; etat = k; cours.setAttribute('data-oeil', k); alerte.className = 'po-alerte' + (k === 'ouvert' ? ' rouge' : ''); mot.textContent = k === 'ouvert' ? 'PLUS UN GESTE' : k ? 'Il remue…' : tel ? 'SECOUE' : 'COURS'; if (k) Effets.vibrer(k === 'ouvert' ? 'alerte' : 20); if (Son.actif && k === 'ouvert') Son.jouer([[740, 0, 0.1], [554, 0.09, 0.22]], 'sawtooth'); }; return o;
      },
      pendules: function (E) { return A2.secouer(E, false); }, tapis: function (E) { return A2.secouer(E, false); }, dragon: function (E) { return A2.secouer(E, true); },
      bols: function (E) {
        var vu = -1, attend = 0, B = ['Gauche', 'Droite'].map(function (t, c) { var a = h('i.po-anneau'), b = toucher(h('button.po-pad.po-bol', { type: 'button', 'aria-label': t }, h('span.po-cercle', {}, h('i.po-fond'), a), h('b', {}, t.toUpperCase())), function () { cote(c); }); b.a = a; return b; });
        function cote(c) { var m = mien(); if (!enJeu() || performance.now() < attend) return; attend = performance.now() + 170; var d = heure() - m[7] / 100 - P.ANNEAU; geste({ c: c, d: Math.round(d * 1000) / 1000 }); Effets.vibrer(14); B[c].classList.remove('part'); void B[c].offsetWidth; B[c].classList.add('part'); }
        return { el: h('div.po-duo.egal', {}, B[0], B[1]), cote: cote, dessiner: function () { var m = mien(); if (!m) return; var o = E.O[m[11]], r = (heure() - m[7] / 100) / P.ANNEAU, libre = m[4] === 2 && m[2] < 12; B.forEach(function (b, c) { var on = !!o && o.c === c; if (vu !== m[11]) b.classList.toggle('vif', on); b.a.style.opacity = on && libre ? borne(r * 3, 0, 1) : 0; if (on) { b.a.style.transform = 'scale(' + (2.5 - 1.5 * borne(r, 0, 1.12)).toFixed(3) + ')'; b.classList.toggle('juste', libre && Math.abs(r - 1) < 0.12); } else b.classList.remove('juste'); }); vu = m[11]; } };
      },
      fil: function () {
        var bat = h('div.po-balancier', {}, h('i'), h('i')), mot = h('b', {}, ''), pad = h('div.po-pad.po-fil', {}, bat, mot), c = h('button.po-pad.po-courir', { type: 'button' }, h('b', {}, 'COURS'), h('small', {}, 'garde le doigt')), g = null, val = 0, court = 0, dit = 9, ditR = 9, envoi = 0, etat = '', cl0 = 0, aig = 0, lis = 0; cible = 0;
        // Lu à chaque image, envoyé dès que la main bouge : c'est elle qui tient l'équilibre.
        function lire2(plus) { var p = g !== null ? val : cl0 ? cl0 * 0.6 : penchant(22) || 0, t = performance.now(); if (!plus) lis += (p - lis) * 0.5; p = cible = lis; if (t - envoi >= 33 && Math.abs(p - dit) > 0.03 || court !== ditR || plus && t - envoi > 300) { dit = p; ditR = court; envoi = t; geste({ n: ++n, p: Math.round(p * 100) / 100, r: court }); } }
        tenir(pad, function (v, e) { g = v ? e.clientX : null; val = 0; }, function (e) { if (g !== null) val = borne((e.clientX - g) / (pad.clientWidth * 0.32), -1, 1); }); tenir(c, function (v) { court = v ? 1 : 0; c.classList.toggle('la', v); if (v) Effets.vibrer('touche'); });
        return { el: h('div.po-duo', {}, pad, c), appuyer: function (v) { court = v ? 1 : 0; }, tic: function (cl) { cl0 = cl; lire2(true); },
          dessiner: function () { var m = mien(); if (!m) return; if (enJeu()) lire2(false); var a = m[6] / 100; aig += (a + m[7] / 100 * 0.06 - aig) * 0.35; bat.style.transform = 'rotate(' + (aig * 42).toFixed(1) + 'deg)'; var k = a > 0.32 ? '◀ PENCHE À GAUCHE' : a < -0.32 ? 'PENCHE À DROITE ▶' : m[10] & 8 ? 'UN PAPILLON !' : 'BIEN DROIT'; if (k !== etat) { etat = k; mot.textContent = k; pad.classList.toggle('chaud', Math.abs(a) > 0.32); if (Math.abs(a) > 0.32) Effets.vibrer(25); } } };
      },
      diriger: function (E, souffle) { // glisser et naviguer : le même geste pour aller à gauche et à droite
        var pt = h('i.po-point'), rail = h('div.po-rail', {}, pt), mot = h('b', {}, souffle ? '' : 'PENCHE'), petit = h('small'), air = h('i'), bm = souffle && !auDoigt() ? boutonMicro() : null, aide = souffle && !auDoigt() ? secours() : null, pad = h('div.po-pad.po-diriger', {}, souffle ? h('div.po-air', {}, air) : null, mot, rail, petit, bm, aide), g = null, val = 0, dit = 9, ditB = 9, envoi = 0, b = 0, entendu = performance.now(), etat = '';
        tenir(pad, function (v, e) { g = v ? e.clientX : null; if (v) val = cible; }, function (e) { if (g === null) return; val = borne(val + (e.clientX - g) / (pad.clientWidth * 0.36), -1, 1); g = e.clientX; });
        return { el: pad, appuyer: function (v) { touches.souffle = v; }, tic: function (cl) {
          var p, t = performance.now(), x; if (cl) cible = borne(cible + cl * 0.16, -1, 1); else if (g !== null && !(Capteurs.actif && Capteurs.incline)) cible = val; else if ((p = penchant(26)) !== null) cible += (p - cible) * 0.6; if (souffle) { x = ecouter(); if (x > 0.2) entendu = t; b = auDoigt() && g !== null || touches.souffle ? 1 : x; }
          if (Math.abs(cible - dit) > 0.015 || Math.abs(b - ditB) > 0.06 || t - envoi > 400) { dit = cible; ditB = b; envoi = t; var v = { n: ++n, p: Math.round(cible * 100) / 100 }; var ou = sc && sc.ici(); if (typeof ou === 'number') v.x = Math.round(ou * 100) / 100; if (souffle) v.b = Math.round(b * 100) / 100; geste(v); }
        }, dessiner: function () {
          var m = mien(); if (!m) return; pt.style.left = 50 + cible * 44 + '%'; var tel = penchant(26) !== null; if (!souffle) { petit.textContent = tel ? '' : 'glisse le doigt ici'; mot.textContent = tel ? 'PENCHE' : 'GLISSE'; return; }
          air.style.transform = 'scaleX(' + (m[7] / 100) + ')'; var k = m[10] & 4 ? 'RESPIRE…' : m[7] < 25 ? 'BIENTÔT À COURT' : auDoigt() ? 'APPUIE' : 'SOUFFLE'; if (k !== etat) { etat = k; mot.textContent = k; pad.classList.toggle('vide', !!(m[10] & 4)); } if (aide) aide.style.display = !sourd() && performance.now() - entendu > 10000 ? '' : 'none'; if (sourd()) entendu = performance.now(); petit.textContent = (!auDoigt() ? sourd() ? 'le micro attend ton accord' : performance.now() - entendu > 3500 ? 'plus fort, tout près du bas du téléphone' : tel ? 'et penche pour diriger' : 'et glisse le doigt pour diriger' : tel ? 'garde le doigt posé, et penche' : 'garde le doigt posé, et glisse-le');
        } };
      },
      glisse: function (E) { return A2.diriger(E, false); }, voile: function (E) { return A2.diriger(E, true); },
      valse: function (E) {
        var fl = h('div.po-fleche'), mot = h('b'), petit = h('small'), pad = h('div.po-pad.po-valse', {}, fl, mot, petit), c0 = null, a0 = null, cumul = 0, reste2 = 0, vu = '', depart = cap(), bouge = 0; fl.innerHTML = '<svg viewBox="0 0 100 100"><circle class="po-tour0" cx="50" cy="50" r="38"/><circle class="po-tour1" cx="50" cy="50" r="38" pathLength="100"/><path d="M50 3l13 9-13 9z"/></svg>'; var arc = fl.querySelector('.po-tour1'), dit = 0;
        function ang(e) { var r = pad.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; } tenir(pad, function (v, e) { a0 = v ? ang(e) : null; }, function (e) { if (a0 === null) return; var a = ang(e), d = a - a0; if (d > 180) d -= 360; if (d < -180) d += 360; a0 = a; cumul += d; bouge = performance.now(); });
        return { el: pad, tic: function (cl) { var c = cap(); if (c0 === null) c0 = c; var d = c - c0; c0 = c; if (Math.abs(d) < 90) { cumul += d; if (Math.abs(d) > 2) bouge = performance.now(); } if (cl) cumul += cl * 16; void depart; void reste2; if (Math.abs(cumul) >= 2 && performance.now() - dit > 60) { dit = performance.now(); geste({ w: Math.round(cumul * 10) / 10 }); cumul = 0; } },
          dessiner: function () { var m = mien(); if (!m) return; var i = Math.min(3, Math.floor(m[7] / P.RONDE.tour + 1e-6)), o = E.O[i], u = m[7] >= P.RONDE.tour * 4 ? 1 : m[7] % P.RONDE.tour / P.RONDE.tour, k = i + '.' + o.c; arc.style.strokeDasharray = (u * 100).toFixed(1) + ' 100'; if (k !== vu) { if (vu && Effets.vibrer) Effets.vibrer('alerte'); vu = k; fl.className = 'po-fleche' + (o.c < 0 ? ' gauche' : ''); pad.classList.toggle('po-g', o.c < 0); mot.textContent = o.c > 0 ? 'TOURNE À DROITE' : 'TOURNE À GAUCHE'; } petit.textContent = 'tour ' + (i + 1) + ' sur 4' + (Capteurs.actif && performance.now() - bouge < 6000 ? '' : ', ou fais des ronds avec le doigt'); } };
      },
      bulle: function (E) {
        var b1 = h('i.po-moi-bulle'), tr = h('i.po-trou'), jau = h('div.po-haut', {}, tr, b1), mot = h('b'), petit = h('small'), bm = auDoigt() ? null : boutonMicro(), aide = auDoigt() ? null : secours(), pad = h('div.po-pad.po-chante', {}, mot, petit, bm, aide), appui = false, dit = 9, envoi = 0, entendu = performance.now(), etat = ''; tenir(pad, function (v) { appui = v && auDoigt(); });
        return { el: h('div.po-duo.etroit', {}, jau, pad), appuyer: function (v) { appui = v; }, tic: function () { var x = ecouter(), t = performance.now(); if (x > 0.2) entendu = t; var b = appui ? 1 : x > 0.12 ? 0.55 + 0.45 * x : 0; if (Math.abs(b - dit) > 0.05 || t - envoi > 400) { dit = b; envoi = t; geste({ n: ++n, b: Math.round(b * 100) / 100 }); } },
          dessiner: function () { var m = mien(); if (!m) return; var s = m[0] / 100 - E.d, o = E.O.filter(function (x) { return x.s > s - 0.3; })[0], y = m[2] / 100; b1.style.bottom = borne(y / 8 * 100, 0, 100) + '%'; tr.style.opacity = o ? 1 : 0; if (o) { tr.style.bottom = o.y / 8 * 100 + '%'; tr.style.height = o.o * 2 / 8 * 100 + '%'; } var d = o ? o.y - y : 0, k = !o ? 'LIBRE !' : d > 0.6 ? auDoigt() ? 'APPUIE !' : 'CHANTE !' : d < -0.6 ? auDoigt() ? 'LÂCHE…' : 'CHUT…' : 'PILE AU MILIEU'; if (k !== etat) { etat = k; mot.textContent = k; pad.setAttribute('data-k', d > 0.6 ? 'haut' : d < -0.6 ? 'bas' : 'ok'); } if (aide) aide.style.display = !sourd() && performance.now() - entendu > 10000 ? '' : 'none'; if (sourd()) entendu = performance.now(); petit.textContent = auDoigt() ? 'garde le doigt posé pour monter' : sourd() ? 'le micro attend ton accord' : performance.now() - entendu > 4000 ? 'plus fort, tout près du bas du téléphone' : 'n’importe quelle note'; } };
      },
    };
    // Le micro d'abord. Le doigt ne remplace le souffle que si le téléphone n'a pas de micro ici, si le joueur l'a refusé ou s'il le demande.
    var sansMicro = false;
    function auDoigt() { return sansMicro || !Micro.possible(); } function sourd() { return !Micro.analyse || Micro.perdu; }
    function boutonMicro() {
      if (!sourd()) return null; var b = toucherClic(h('button.po-micro', { type: 'button' }, '🎙️ Autoriser le micro'), function () { b.disabled = true; b.textContent = 'Réponds « Autoriser »'; Micro.demander().then(function () { b.remove(); }, function () { sansMicro = true; epCle = ''; monterEpreuve(); proclamer('Pas de micro : garde le doigt posé', 'rouge', 1800); }); }); return b;
    }
    // Safari n'ouvre la demande que sur un vrai clic, pas dès que le doigt se pose.
    function toucherClic(e, f) { ['pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach(function (q) { e.addEventListener(q, function (x) { x.stopPropagation(); }); }); e.addEventListener('click', function (x) { x.stopPropagation(); f(); }); return e; }
    // Au bout de dix secondes sans rien entendre, on propose le doigt : personne ne reste bloqué.
    function secours() { return toucherClic(h('button.po-secours', { type: 'button' }, 'Le micro n’entend rien ? Jouer au doigt'), function () { sansMicro = true; epCle = ''; monterEpreuve(); }); }
    // Le souffle et la voix : on retire le bruit de la pièce, puis il faut dépasser un vrai seuil. La musique de la télé ne suffit pas.
    function ecouter() { if (sourd()) return 0; var v = Micro.niveau(); fond = Math.min(0.5, fond + (v - fond) * (v < fond ? 0.2 : 0.004)); return borne((v - Math.max(0.27, fond + 0.1)) / 0.28, 0, 1); }

    function monterEpreuve() {
      var m = mien(), k = !m || !vif(S) ? '' : S.phase === 'decompte' ? 'attente' : m[4] === 4 ? 'fini' : m[4] === 0 ? 'marche' + m[5] : m[4] === 1 ? 'lire' + m[5] : 'ep' + m[5]; k = k && S.manche + k + (sc ? 'i' : ''); if (k === epCle) { if (m && m[4] === 1) { var c = pupitre.querySelector('.po-compte'); if (c) c.style.transform = 'scaleX(' + borne(m[8] / 170, 0, 1) + ')'; } return; }
      epCle = k; ep = null; Capteurs.secousse = null; alerte.className = 'po-alerte'; touches = {}; cible = 0; pupitre.className = 'po-pupitre'; if (!k) { remplir(pupitre); return; } var E = m[5] >= 0 ? C.E[m[5]] : null, N = C.E[m[5] + 1], J = E && JEU[E.type];
      if (k.indexOf('lire') > 0) { var souffle = E.type === 'voile' || E.type === 'bulle', sans = J[2] && (souffle ? auDoigt() : !Capteurs.actif || !brut(E.type, sc)); fond = Math.min(fond, 0.3); remplir(pupitre, h('div.po-avant', {}, picto(E.type), h('h2', {}, J[0]), h('p', {}, sans ? J[2] : J[1]), souffle && !auDoigt() ? boutonMicro() : null, h('div.po-barre', {}, h('i.po-compte')))); Effets.vibrer('alerte'); }
      else if (k.indexOf('ep') > 0) { ep = A2[E.type](E); remplir(pupitre, ep.el); Capteurs.secousse = ep.secouer && !sc ? ep.secouer : null; Effets.vibrer('choc'); }
      else if (k.indexOf('fini') > 0) { var i = rangMoi(); remplir(pupitre, h('div.po-avant.po-fini', {}, h('h2', {}, ieme(placeDe(T, i)) + ' au gong !'), h('p', {}, chrono(m[13] / 100) + (m[9] ? ', ' + m[9] + (m[9] > 1 ? ' cicatrices d’or' : ' cicatrice d’or') : ', intact')), S.monde.record ? h('p', {}, m[13] / 100 <= S.monde.record ? 'Ton record sur ce service !' : 'Ton record : ' + chrono(S.monde.record)) : null)); Effets.vibrer('fin'); }
      else remplir(pupitre, h('div.po-avant.po-suite', {}, N ? [picto(N.type), h('h2', {}, N ? 'Ensuite : ' + JEU[N.type][0].charAt(0).toLowerCase() + JEU[N.type][0].slice(1) : '')] : h('h2', {}, 'Au gong !')));
    }

    function clavier(e) {
      if (!enJeu() || !ep || document.querySelector('.feuille')) return; var bas = e.type === 'keydown', k = e.key, neuf = bas && !e.repeat; if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); touches[k] = bas; if (neuf && ep.cote) ep.cote(k === 'ArrowLeft' ? 0 : 1); return; }
      if (k === ' ' || k === 'ArrowUp') { e.preventDefault(); if (ep.appuyer) return ep.appuyer(bas); if (neuf && ep.sauter && k === ' ') return ep.sauter(); if (neuf && ep.secouer) ep.secouer(); }
    }
    window.addEventListener('keydown', clavier); window.addEventListener('keyup', clavier);
    toucher(terrain, function () { if (ep && ep.sauter && enJeu()) ep.sauter(); }); // sur toute l'image, un doigt posé saute
    var tic = setInterval(function () { var m = mien(); if (S.phase === 'decompte' || m && (m[4] === 0 || m[4] === 1)) regler(); if (enJeu() && ep && ep.tic) ep.tic((touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0)); }, 60), vieux = 0;
    function boucle(t) { if (!vivant) return; requestAnimationFrame(boucle); var dt = Math.min(0.1, (t - (vieux || t)) / 1000); vieux = t; if (ep && ep.dessiner && !document.hidden) ep.dessiner(dt); } requestAnimationFrame(boucle);

    function peindre() {
      var m = mien(), i = rangMoi(), x; monterEpreuve(); ruban.maj(S, T, moi.id); if (!m || !vif(S)) { rang.textContent = ''; detail.textContent = S.phase === 'fin' || S.phase === 'annonce' || S.phase === 'bilan' ? '' : S.moi ? 'Tu pars à la prochaine course' : 'Tu regardes'; reste.textContent = ''; return; }
      x = ieme(placeDe(T, i)) + ' sur ' + T.j.length; if (rang.textContent !== x) rang.textContent = x; x = m[9] ? m[9] + (m[9] > 1 ? ' casses' : ' casse') : 'intact'; if (detail.textContent !== x) detail.textContent = x; x = T.c !== null && m[4] !== 4 && S.phase === 'jeu' ? 'Fin dans ' + T.c + ' s' : ''; if (reste.textContent !== x) reste.textContent = x;
    }
    function proclamer(t, ton, ms) { clearTimeout(annoncer); remplir(bandeau, h('b' + (ton ? '.' + ton : ''), {}, t)); annoncer = setTimeout(function () { remplir(bandeau); }, ms || 1200); }
    function quand(v) {
      bruiter(v, false, moi.id); var q = v[0]; if (q === 'arrive' && v[1] !== moi.id) { var j = joueurDe(S, v[1]); if (j && v[2] === 1) proclamer(j.nom + ' est au gong !', 'rouge', 1800); return; } if (v[1] !== moi.id) return;
      if (q === 'bris') { Effets.vibrer('choc'); proclamer(v[3] ? 'Allez, on t’aide à passer' : (CASSE[v[2]] || 'Cassé') + ' !', 'rouge', 1500); } if (q === 'chute') Effets.vibrer('alerte'); if (q === 'recolle') { Effets.vibrer('bien'); } if (q === 'parfait') { Effets.vibrer('bien'); if (v[3] > 1) proclamer('Parfait ×' + v[3], 'or', 800); else proclamer('Parfait', 'or', 600); } if (q === 'faux') { Effets.vibrer('rate'); proclamer(v[2] ? 'De l’autre côté !' : 'Trop tôt ou trop tard', 'rouge', 700); }
      if (q === 'porte') { Effets.vibrer('bien'); if (v[3] > 1) proclamer('Vitesse ×' + v[3], 'or', 700); } if (q === 'rate') Effets.vibrer('rate'); if (q === 'cogne') { Effets.vibrer('choc'); proclamer('Un sucre !', 'rouge', 700); } if (q === 'courant') { Effets.vibrer('bien'); proclamer('Courant d’or !', 'or', 800); } if (q === 'centre') { Effets.vibrer('bien'); proclamer('En plein milieu', 'or', 700); } if (q === 'tour') Effets.vibrer('bien'); if (q === 'papillon') proclamer(v[2] < 0 ? '◀ Un papillon se pose à gauche' : 'Un papillon se pose à droite ▶', '', 1500); if (q === 'essouffle') Effets.vibrer('rate');
    }

    // ----- les cartes, entre deux courses -----
    function pret(t) {
      var j = joueurDe(S, moi.id); if (!S.moi) return null; if (j && j.pret) return h('p.attente', {}, 'Prêt. On attend les autres.');
      return h('button.principal', { type: 'button', onclick: function (e) {
        e.currentTarget.disabled = true; sansMicro = false; if (!Son.actif && !live.teles && S.hote === moi.id) Son.ouvrir(true); var p = Promise.resolve(); if (!Capteurs.actif && Capteurs.possible()) p = Capteurs.demander().catch(function () { /* refusé : le doigt marche aussi */ });
        if (S.phase === 'annonce' && micro() && Micro.possible() && sourd()) p = p.then(function () { return Micro.demander(); }).catch(function () { /* refusé : le bouton revient au début de l'épreuve */ }); agir({ type: 'pret' }); return p;
      } }, t);
    }
    function micro() { return S.monde && S.monde.epreuves.some(function (e) { return e[0] === 'voile' || e[0] === 'bulle'; }); }
    function couvrir() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.manche === 1; return h('div.po-carte', {}, h('p.categorie', {}, titre(S), double(M.fois)), h('h1', {}, M.nom), h('p.po-regle', {}, premier ? 'Chacun sa piste. Le premier au gong gagne. Cassé ? On te recolle à l’or.' : M.regle), micro() ? h('div.po-accord', {}, h('b', {}, M.epreuves.some(function (e) { return e[0] === 'bulle'; }) ? '🎙️ Ici, on chante et on souffle' : '🎙️ Ici, on souffle pour avancer'), Essai.monter('micro'), h('small', {}, 'Rien n’est enregistré ni envoyé.')) : null, programme(M, false, !!sc), pret(premier ? 'En piste !' : 'Je suis prêt')); }
      if (S.phase === 'bilan') { var l = S.resultat.lignes[moi.id]; return h('div.po-carte', {}, h('p.categorie', {}, titre(S), double(S.resultat.fois)), h('h1', {}, l && l.ok ? 'La course est à toi !' : S.resultat.titre), l && !l.neutre ? h('p.po-mien', {}, l.texte.charAt(0).toUpperCase() + l.texte.slice(1), h('b', {}, '+' + virgule(l.points))) : null, h('p', {}, S.resultat.sousTitre), offrir(), resultats(S), pret(S.manche < S.total ? 'Course suivante' : 'Voir le podium')); }
      if (S.phase === 'fin') return h('div.po-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); return null;
    }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + (joueurDe(S, o.cible) || { nom: 'quelqu’un' }).nom + '.');
      return h('div.don', {}, h('b', {}, 'Tu offres une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('La partie', h('div', {}, h('p', {}, 'Chacun sa piste, et le premier au gong gagne. Si tu te casses trois fois au même endroit, on te fait passer.'), h('ul.po-prog', {}, Object.keys(JEU).map(function (k) { return h('li', {}, picto(k), h('div', {}, h('b', {}, JEU[k][0]), h('small', {}, JEU[k][1]))); })), hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'bilan' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '. Gagne une course pour revenir à ×1.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    // En social, la télé montre la piste : le téléphone est une manette. Si la télé s'éteint, la scène revient toute seule.
    function monter() { var veut = !Social.actif(S); if (veut && !sc) { sc = D.Scene({ moi: moi.id, horloge: horloge, vise: function () { var m = mien(); return enJeu() && ep && ep.tic ? cible : null; } }); zone.appendChild(sc.el); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('social', !sc); }
    function etat() { var l = S.resultat && S.resultat.lignes[moi.id]; document.body.setAttribute('data-etat', S.phase === 'jeu' ? rangMoi() >= 0 ? 'joue' : 'regarde' : l ? l.ok ? 'gagne' : l.points ? 'attend' : 'perd' : 'attend'); }
    el.addEventListener('touchmove', function (e) { if (vif(S) && e.cancelable && !(e.target.closest && e.target.closest('.po-voile, .voile'))) e.preventDefault(); }, { passive: false });
    var garde = veilleur(function () { return S; });
    return { el: el, scene: function () { return sc; }, horloge: horloge,
      trame: function (t) { garde.vu(); if (t.raz) { T = null; horloge.raz(); if (sc) sc.recevoir(t); return; } if (!S.monde || t.m !== S.manche) return; horloge.recevoir(t.t); if (sc) sc.recevoir(t); T = t; (t.ev || []).forEach(quand); peindre(); },
      fin: function () { vivant = false; if (sc) sc.fin(); garde.fin(); clearInterval(tic); clearTimeout(annoncer); Capteurs.secousse = null; if (Micro.flux || Micro.attend) Micro.fermer(); if (compte) compte(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('keydown', clavier); window.removeEventListener('keyup', clavier); },
      maj: function (s, l) {
        S = s; if (l) live = l; C = s.monde ? piste(s.monde) : C; el.setAttribute('data-lieu', s.monde ? s.monde.cle : P.LIEUX[s.dernier || 0].cle); monter(); if (s.monde) { T = s.monde.trame; horloge.recevoir(T.t); } if (sc) sc.charger(s); var j = joueurDe(s, moi.id), q = s.phase + s.cle + (j && j.pret) + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase === 'bilan' ? JSON.stringify([s.offre, s.joueurs.map(function (x) { return x.pos; })]) : '');
        if (q !== cle) { var haut = cle && cle.indexOf(s.phase + s.cle) === 0 ? voile.scrollTop : 0; cle = q; var carte = couvrir(); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); voile.scrollTop = haut; if (s.phase !== 'jeu') remplir(bandeau); }
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'En piste !', dans: sc ? terrain : pupitre }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; } peindre(); trinquer(); etat();
      } };
  }

  // ---------- télé : le paravent ----------
  function tele(s0) {
    var S = s0, T = null, C = null, cle = null, crie = null, compte = null, gros = h('div.po-gros', { 'aria-live': 'polite' }), voile = h('div.po-voile-tv'), paravent = h('div.po-paravent'), ruban = Ruban(), lieu = h('b'), reste = h('b.po-fin-dans'), E = {}, liste = '', horloge = D.Horloge(), etats = {}, vivant = true;
    var zone = h('div.po-scene-tv'), sc = D.Scene({ tele: true, horloge: horloge }); zone.appendChild(sc.el);
    function nom(id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; }
    function hurler(t, ton, ms) { clearTimeout(crie); remplir(gros, h('b' + (ton ? '.' + ton : ''), {}, t)); crie = setTimeout(function () { remplir(gros); }, ms || 1800); }
    function dire(id, t, ton, ms) { var e = E[id]; if (!e) return; clearTimeout(e.m); remplir(e.mot, h('b' + (ton ? '.' + ton : ''), {}, t)); e.m = setTimeout(function () { remplir(e.mot); }, ms || 900); }
    function quand(v) {
      bruiter(v, true); var q = v[0], id = v[1]; if (q === 'arrive') { if (v[2] === 1) hurler(nom(id) + ' frappe le gong !', 'or', 2600); dire(id, ieme(v[2]) + ', ' + chrono(v[3]), 'or', 1e6); } if (q === 'bris') dire(id, v[3] ? 'On l’aide à passer' : (CASSE[v[2]] || 'Cassé').replace('Il t’a vu', 'Repéré') + ' !', 'rouge', 1400); if (q === 'parfait') dire(id, v[3] > 1 ? 'Parfait ×' + v[3] : 'Parfait', 'or', 600); if (q === 'faux') dire(id, v[2] ? 'Mauvais côté' : 'Raté', 'rouge', 600); if (q === 'porte' && v[3] > 1) dire(id, 'Vitesse ×' + v[3], 'or', 700); if (q === 'cogne') dire(id, 'Un sucre !', 'rouge', 700); if (q === 'courant') dire(id, 'Courant d’or', 'or', 800); if (q === 'centre') dire(id, 'Plein milieu', 'or', 700); if (q === 'compte') hurler('Encore ' + v[1] + ' secondes', 'rouge', 2200);
      if (q === 'lire' && S.options.voix && v[3] === 0 && !etats.dit) { etats.dit = 1; Voix.dire(JEU[v[2]][3] + '.'); }
    }
    function dresser() {
      var g = S.monde.figurines, k = g.join(); if (k === liste) return; liste = k; E = {}; var G = D.panneaux(g.length); remplir(paravent, g.map(function (id, i) { var j = joueurDe(S, id), c = G[i]; if (!j) return null; var pl = h('b.po-place'), geste2 = h('div.po-consigne'), mot = h('div.po-mot'), jauge = h('i'), J = h('div.po-souffle', {}, jauge); E[id] = { pl: pl, g: geste2, mot: mot, j: jauge, J: J, k: '' }; E[id].el = h('section.po-panneau' + (c.h < 1 ? '.po-petit' : ''), { style: '--c:' + j.couleur + ';left:' + c.x * 100 + '%;top:' + c.y * 100 + '%;width:' + c.l * 100 + '%;height:' + c.h * 100 + '%' }, h('header', {}, jetonJoueur(j), h('b.po-nom', {}, j.nom), pl), mot, geste2, J); return E[id].el; }));
    }
    function peindre() {
      if (!T || !S.monde) return; dresser(); ruban.maj(S, T); C = piste(S.monde); lieu.textContent = S.monde.nom; reste.textContent = T.c !== null && S.phase === 'jeu' ? T.c : ''; reste.style.visibility = T.c !== null && S.phase === 'jeu' ? '' : 'hidden';
      S.monde.figurines.forEach(function (id, i) {
        var e = E[id], v = T.j[i]; if (!e || !v) return; var x = ieme(placeDe(T, i)); if (e.pl.textContent !== x) e.pl.textContent = x; e.pl.classList.toggle('tete', x === '1er'); var X = v[5] >= 0 ? C.E[v[5]] : null, ph = v[4], k = !X || !vif(S) || S.phase === 'decompte' ? '' : ph === 1 ? 'lire' + v[5] : ph === 2 || ph === 3 ? X.type === 'valse' ? 'v' + X.O[Math.min(3, Math.floor(v[7] / P.RONDE.tour + 1e-6))].c : 'jeu' + v[5] : '';
        if (k !== e.k) { e.k = k; remplir(e.g, !k ? null : ph === 1 ? h('div.po-avant-tv', {}, picto(X.type), h('div', {}, h('b', {}, JEU[X.type][0]), h('span', {}, JEU[X.type][3]))) : X.type === 'valse' ? h('div.po-sens' + (k === 'v-1' ? '.gauche' : ''), {}, k === 'v-1' ? '↺ À gauche' : 'À droite ↻') : null); }
        var souffle = X && X.type === 'voile' && ph === 2; e.J.style.opacity = souffle ? 1 : 0; if (souffle) { e.j.style.transform = 'scaleX(' + v[7] / 100 + ')'; e.J.classList.toggle('vide', !!(v[10] & 4)); }
        var oeil = ''; if (X && X.type === 'dragon' && ph === 2) { var w = P.oeil(C, T.t / 1000), t = T.t / 1000; oeil = t >= w[1] && t < w[2] ? 'ouvert' : t >= w[0] && t < w[1] ? 'remue' : ''; } if (e.o !== oeil) { e.o = oeil; e.el.setAttribute('data-oeil', oeil); }
      });
    }
    function carte() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.manche === 1; return h('div.po-titre' + (premier ? '.premier' : ''), {}, h('div.po-titre-g', {}, h('p', {}, premier ? 'La nuit, le service à thé s’éveille' : titre(S), double(M.fois)), h('h1', {}, premier ? 'Porcelaine' : M.nom), h('p.po-regle', {}, premier ? 'Chacun sa piste. Le premier au gong gagne. Cassé ? On te recolle à l’or.' : M.regle)), programme(M, true)); }
      if (S.phase === 'bilan') return h('div.po-pan' + (S.joueurs.length > 5 ? '.serre' : ''), {}, h('h1', {}, S.resultat.titre), h('p', {}, S.resultat.sousTitre), verres(S), resultats(S)); if (S.phase === 'fin') return h('div.po-pan' + (S.joueurs.length > 5 ? '.serre' : ''), {}, podium(S)); return null;
    }
    var garde = veilleur(function () { return S; }); void vivant;
    var el = h('div.tv.po-tv', {}, zone, paravent, h('header.po-haut-tv', {}, h('b.logo', {}, 'LAIP'), lieu, ruban.el, reste, sablier()), gros, voile);
    return { el: el, scene: sc, horloge: horloge, trame: function (t) { garde.vu(); if (t.raz) { T = null; horloge.raz(); sc.recevoir(t); return; } if (S.monde && t.m === S.manche) { horloge.recevoir(t.t); sc.recevoir(t); T = t; (t.ev || []).forEach(quand); peindre(); } }, fin: function () { vivant = false; sc.fin(); garde.fin(); clearTimeout(crie); if (compte) compte(); },
      maj: function (s) {
        S = s; el.setAttribute('data-lieu', s.monde ? s.monde.cle : P.LIEUX[s.dernier || 0].cle); if (s.monde) { T = s.monde.trame; horloge.recevoir(T.t); } sc.charger(s); var q = s.phase + s.cle + JSON.stringify([s.classement, s.verres]); if (q !== cle) { cle = q; remplir(voile, carte()); if (s.phase !== 'jeu') remplir(gros); if (s.phase === 'annonce') { liste = ''; etats = {}; } } var v = vif(s); el.classList.toggle('en-course', v); paravent.style.display = v ? '' : 'none';
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'En piste !', dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; } peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler2) {
    var hote = s.hote === moi.id, r = s.porcelaine;
    return h('div', {}, h('p', {}, s.joueurs.length < 2 ? 'Il faut être deux. Ajoute un joueur IA si tu es seul.' : 'Chacun sa piste, tous en même temps : on secoue, on penche, on souffle, on chante, on tourne. Le premier au gong gagne.'),
      hote ? [h('label', {}, 'Combien de courses ?'), rang([{ v: 1, t: 'Une seule' }, { v: 3, t: 'Les trois services' }], r.tours, regler2('tours')), h('label', {}, 'Quand le premier arrive'), rang([{ v: 'bout', t: 'On laisse finir (90 s)' }, { v: 'court', t: 'Vite (40 s)' }], r.temps, regler2('temps')), h('label', {}, 'Niveau des joueurs IA'), rang([{ v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }], r.niveau, regler2('niveau'))] : null);
  }
  return { icone: '🫖', affiche: D.affiche, depart: 'Ouvrir la vitrine', trinque: 'Le dernier de chaque course trinque. À trois et plus, le vainqueur offre parfois une pénalité.', signature: function (s) { return [s.porcelaine]; }, etiquette: function (j, s) { return (j.bot ? 'figurine IA' : 'figurine de porcelaine') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
