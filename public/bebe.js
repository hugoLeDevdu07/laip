// Bébé Monstre ! Côté écrans : le berceau (le seul téléphone qui circule), les téléphones de ceux qui gardent la maison, et la télé.
// Le dessin est dans bebe-dessin.js, les gestes dans bebe-corps.js, les bruits dans bebe-sons.js, les mots et les chiffres dans bebe-regles.js.
var Modules = window.Modules || {};
Modules.bebe = (function () {
  var D = BebeDessin, G = BebeRegles, C = BebeCorps, Z = BebeSons, borne = G.borne;
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function nomDe(s, id) { var j = joueurDe(s, id); return j ? j.nom : 'quelqu’un'; }
  // Un « ? » ou un « : » ne commence jamais une ligne : l'espace d'avant ne se coupe pas.
  function colle(t) { return t.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); }
  function coller(e) { if (!e) return e; for (var i = 0; i < e.childNodes.length; i++) { var n = e.childNodes[i]; if (n.nodeType === 3) { var t = colle(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; } else coller(n); } return e; }
  function ecrire(e, t) { if (e.vu !== t) { e.vu = t; e.textContent = colle(t); } }
  function montrer(e, oui) { if (e.la !== oui) { e.la = oui; e.style.display = oui ? '' : 'none'; } }
  function maintenant() { return performance.now() / 1000; }
  // L'heure du moment en cours, entre deux nouvelles du PC : la première arrivée est la plus juste, les autres ont traîné sur le Wi-Fi.
  function Horloge() { var ecart = null, cle = null, figee = null; return { recevoir: function (k, te) { var x = te - maintenant(); if (k !== cle || figee !== null) { cle = k; ecart = x; figee = null; } else ecart = x > ecart ? x : ecart + (x - ecart) * 0.03; }, figer: function (oui) { if (oui && figee === null && ecart !== null) figee = Math.max(0, maintenant() + ecart); }, lire: function () { return figee !== null ? figee : ecart === null ? 0 : Math.max(0, maintenant() + ecart); } }; }

  // ---------- morceaux communs ----------
  function doudous(n) { var l = [], i; for (i = 0; i < 3; i++) l.push(h('i' + (i < n ? '.bm-la' : ''), {}, '🧸')); return h('span.bm-doudous', { role: 'img', 'aria-label': n + (n > 1 ? ' doudous' : ' doudou') }, l); }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function medailles(l, s) { return h('div.bm-medailles', {}, l.map(function (m) { var j = joueurDe(s, m.id); return j ? h('div', {}, h('span', {}, m.icone), h('div', {}, h('b', {}, j.nom), h('small', {}, m.nom + ' : ' + m.dit))) : null; })); }
  function regles() {
    return h('ul.bm-regles', {}, [['🤲', 'Un seul téléphone circule', 'Le bébé dort dedans. On le passe doucement, un pouce dessus, sans le secouer.'], ['🍼', 'Qui le tient lui donne un soin', 'Un soin doux le calme mais la nuit avance peu. Un soin osé l’excite, et la nuit avance bien plus.'], ['🏠', 'Les autres gardent la maison', 'Chien, réveil, porte : fais taire ce qui sonne sur ton téléphone, si possible avant que ça sonne.'], ['🌙', 'S’il ouvre un œil', 'Tous debout ! On le berce au rythme de la lune, et on chante. Une berceuse ratée coûte un doudou.']].map(function (x) { return h('li', {}, h('span', {}, x[0]), h('div', {}, h('b', {}, x[1]), h('small', {}, x[2]))); }));
  }
  // Ce qui se passe, en une phrase, pour qui ne tient pas le bébé.
  function phrase(s, t) {
    var m = s.monde, v = m.visage.nom; if (!m) return ''; if (m.egare) return 'Le berceau ne répond plus';
    if (m.e === 'souffle') return 'On souffle un peu'; if (m.e === 'passe') return m.porteur ? nomDe(s, m.porteur) + ' passe ' + v + ' à ' + nomDe(s, m.vers) : nomDe(s, m.vers) + ' prend ' + v;
    if (m.e === 'choix') return nomDe(s, m.porteur) + ' choisit un soin'; if (m.e === 'soin') return nomDe(s, m.porteur) + ' ' + G.SOINS[m.soin].tele; if (m.e === 'fait' && m.bilan) return m.bilan.ok ? 'Bravo ' + nomDe(s, m.bilan.id) + ' !' : 'Le soin n’est pas fini';
    if (m.e === 'crise') return m.cause || 'Il ouvre un œil !'; if (m.e === 'apres') return m.apres.ok ? 'Il s’est rendormi' : m.apres.doudous ? 'Il a pris un doudou pour se calmer' : 'Il n’a plus de doudou…'; if (m.e === 'table') return 'Posez-le sur la table. Chut…'; if (m.e === 'aube') return 'Le soleil est levé !'; void t; return '';
  }
  // Le bébé dessiné dans un carré, sur l'écran de tout le monde. x : son éveil lissé.
  function etatBebe(s, T, te) { var m = s.monde, e = m ? m.e : ''; return { crie: e === 'crise' ? borne(1.05 - (T ? T.c : 0) / 125, 0.2, 1) * D.lisse(te * 2) : e === 'apres' ? m.apres.ok ? borne(0.3 - te, 0, 1) : borne(1.4 - te * 0.4, 0, 1) : 0, content: e === 'fait' && m.bilan && m.bilan.ok || e === 'aube' ? 1 : 0 }; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, T = null, H = Horloge(), vivant = true, cle = '', cleM = '', pretDit = null, plein = null, vues = {}, avant = 0, eveil = 0, humeur = 0, sonIci = false, petit = s0.monde && s0.monde.e === 'passe' ? 1 : 0;
    // le berceau
    var pencher = C.Penche(), sens = C.Envers(false), taper = C.Tapes(), oreille = C.Oreille(), bercer = C.Berceur(), chanter = null, soin = null, soinCle = '', soinPeut = false, tourne0 = 0, file = [], pic = 0, picV = 0, picM = 0, fautes = 0, numero = Date.now() % 1e8, envoiA = 0, occupe = false, sait = '', saitA = 0, choisi = null, tenus = { haut: false, bas: false }, prisA = {}, pris = null, bruitM = 0, voix = 0, tapeV = 0, sonSoin = 0, derniereNote = 0, tetine = false;
    // la maison
    var calmer = null, calmeN = 0, calmeA = -9, claqueA = -9, note = 0, noteA = 0, glisse = 0;
    // le doigt sur la scène
    var doigt = null, doigtId = null, touche = null, doigts = 0;

    var scene = D.Toile('bm-scene', peindre, 1500), ordre = h('p.bm-ordre', { role: 'status' }), aide = h('p.bm-aide'), cartes = h('div.bm-cartes'), barre = h('div.bm-barre', {}, h('i')), eveilE = h('div.bm-eveil', {}, h('i'), h('span', {}, '👁️')), infos = h('div.bm-infos');
    var padH = pad('haut'), padB = pad('bas'), secours = h('div.bm-secours'), reprise = Reprise.bouton('.principal.bm-reprise', function () { sait = ''; });
    var verrou = h('button.bm-verrou', { type: 'button', 'aria-label': 'Menu : garde le doigt dessus' }, h('i'), '≡'), berceau = h('div.bm-berceau', {}, scene.el, h('div.bm-entete', {}, verrou, eveilE, infos), h('div.bm-dire', {}, ordre, aide, barre), cartes, padH, padB, secours);
    var sceneG = D.Toile('bm-scene', peindreGarde, 1300), ligne = h('p.bm-ligne'), petite = h('div.bm-petit', {}, h('i')), titreG = h('p.bm-ordre', { role: 'status' }), aideG = h('p.bm-aide'), rail = h('div.bm-rail', {}, h('i')), secoursG = h('div.bm-secours');
    var garde = h('div.bm-garde', {}, h('div.bm-tete', {}, petite, h('div.bm-dd'), Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), ligne, h('div.bm-dire', {}, titreG, aideG), sceneG.el, rail, secoursG);
    var voile = h('div.bm-voile'), cache = h('div.bm-cache', { 'aria-hidden': 'true' }, Pause.bouton()), el = h('main.bm-tel', {}, berceau, garde, voile, reprise);
    function pad(ou) { return h('div.bm-pad.bm-' + ou, { role: 'button', 'aria-label': 'Pose ton pouce ici' }, h('i'), h('span.bm-patte', {}, '🐾'), h('b')); }

    function M() { return S.monde; }
    function tele() { return !!(live && live.teles); } // sans télé, chaque téléphone montre tout
    function aMoi() { return !!M() && M().berceau === moi.id; } // ce téléphone est le berceau
    function sonore() { return Son.actif && !tele(); }
    function capteurs() { return Capteurs.actif && Capteurs.incline && Reprise.dit.mouvement !== false; }
    function micro() { return !!Micro.analyse && !Micro.perdu && Reprise.dit.micro !== false; }
    function jePret() { var j = joueurDe(S, moi.id); return pretDit === S.cle || !!(j && j.pret); }
    function ouvrirSon() { if (Son.coupe || Son.actif) return; Son.ouvrir(true); sonIci = true; }

    // ----- le doigt, dans le carré de 100 sur 100 où tout se dessine -----
    function cadre(l, h2) { var k = Math.min(l * 0.96, h2 * 0.96) / 100, y = 0.5; if (aMoi()) { k = Math.min(l * (0.94 - 0.32 * petit), h2 * (0.55 - 0.23 * petit)) / 100; y = 0.61 - 0.005 * petit; } return { k: k, x: l / 2 - 50 * k, y: h2 * y - 50 * k }; }
    function place(e) { var c = aMoi() ? scene : sceneG, r = c.el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (aMoi() && sens.lire()) { x = r.width - x; y = r.height - y; } var f = cadre(r.width, r.height); return { x: (x - f.x) / f.k, y: (y - f.y) / f.k }; }
    [scene, sceneG].forEach(function (c) { Doigt.suivre(c.el, { tenu: function () { return doigtId; }, pose: function (e) { doigtId = e.pointerId; doigt = place(e); touche = doigt; if (rail.la) suivreRail(e); }, bouge: function (e) { doigt = place(e); if (rail.la) suivreRail(e); }, leve: function () { doigtId = null; doigt = null; } }); });
    function suivreRail(e) { var r = rail.getBoundingClientRect(); glisse = borne(((e.clientX - r.left) / r.width - 0.5) * 2.2, -1, 1); }
    Doigt.suivre(rail, { tenu: function () { return doigtId; }, pose: function (e) { doigtId = e.pointerId; suivreRail(e); }, bouge: suivreRail, leve: function () { doigtId = null; } });
    // Deux pouces en même temps : chaque patte suit le sien. Sans écran tactile, un clic la tient enfoncée.
    [[padH, 'haut'], [padB, 'bas']].forEach(function (x) {
      var p = x[0], q = x[1], id = null, tactile = false; function tenir(v) { tenus[q] = v; prisA[q] = v ? maintenant() : 0; p.classList.toggle('bm-tenu', v); } p.lacher = function () { id = null; tenir(false); };
      Doigt.suivre(p, { tenu: function () { return id; }, pose: function (e) { id = e.pointerId; tactile = e.pointerType !== 'mouse'; if (tactile) tenir(true); else tenir(!tenus[q]); }, leve: function () { id = null; if (tactile) tenir(false); } });
    });
    // Le menu du berceau attend un appui long : dans les mains de tout le monde, un doigt s'égare toujours.
    (function () { var m = null; function fin() { clearTimeout(m); m = null; verrou.classList.remove('bm-appuie'); } verrou.addEventListener('pointerdown', function (e) { e.preventDefault(); fin(); verrou.classList.add('bm-appuie'); m = setTimeout(function () { fin(); menu(); }, 750); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { verrou.addEventListener(n, function () { if (m) { fin(); if (n === 'pointerup') dire('Garde le doigt dessus pour ouvrir le menu.', 1800); } }); }); verrou.addEventListener('click', function (e) { if (e.detail === 0) menu(); }); })();
    ['contextmenu', 'selectstart', 'dragstart'].forEach(function (n) { el.addEventListener(n, function (e) { e.preventDefault(); }); });
    el.addEventListener('touchmove', function (e) { if (S.phase === 'jeu' && e.cancelable && !(e.target.closest && e.target.closest('.voile'))) e.preventDefault(); }, { passive: false });
    function compterDoigts(e) { doigts = e.touches.length; } ['touchstart', 'touchend', 'touchcancel'].forEach(function (n) { window.addEventListener(n, compterDoigts, { capture: true, passive: true }); });

    // ----- les capteurs du berceau -----
    function mouvement(e) { var a = e.accelerationIncludingGravity, p = Capteurs.pesanteur; if (!a || a.x === null || !p || Pause.actif() || !soin || soin.id !== 'rot') { return; } var t = e.timeStamp / 1000, dt = borne(t - (mouvement.t || t), 0, 0.1), x = a.x - p[0], y = a.y - p[1], z = a.z - p[2], f = taper(dt, Math.sqrt(x * x + y * y + z * z)); mouvement.t = t; if (f) file.push(f); }
    window.addEventListener('devicemotion', mouvement);
    function direSait(t) { var g = capteurs() ? 1 : 0, k = [g, g && (Capteurs.gyro || Capteurs.boussole) ? 1 : 0, micro() ? 1 : 0], q = k.join(); if (q === sait && t - saitA < 6) return; sait = q; saitA = t; geste({ k: 1, g: k[0], t: k[1], m: k[2] }); }
    function envoyer(t, presse) {
      var m = M(); if (occupe || !presse && t - envoiA < 0.08) return; envoiA = t; occupe = true; var v = { b: 1, i: ++numero }, r = function (x) { return Math.round(x * 1000) / 1000; };
      if (capteurs()) v.a = r(Math.max(pic, Capteurs.agite)); pic = 0; if (micro()) { v.m = r(picM); picM = 0; } v.d = m.e === 'passe' ? (tenus.haut ? 1 : 0) + (tenus.bas ? 1 : 0) : Math.max(doigts, doigtId !== null ? 1 : 0); if (m.e === 'passe') v.h = tenus.haut && !tenus.bas ? 2 : 1;
      if (soin && m.e === 'soin') { v.p = r(soin.p); v.s = m.tour; if (fautes) { v.f = Math.min(16, fautes); fautes = 0; } } if (pris === m.tour && m.e === 'passe') v.o = m.tour; if (m.e === 'crise') { v.r = r(note); v.v = r(picV); picV = 0; }
      var fini = function () { occupe = false; }; api('/api/action', { type: 'jeu', v: v }).then(fini, fini);
    }
    function pasBerceau(dt, t, te) {
      var m = M(), cap = capteurs(), E, i; if (!m || m.egare) { if (m) { direSait(t); envoyer(t); } return; } direSait(t); if (cap) pic = Math.max(pic, Capteurs.agite);
      if (cap && ['passe', 'soin', 'table'].indexOf(m.e) < 0 && !(m.e === 'crise' && te > 3) && sens.pas(dt, Capteurs.beta, Capteurs.gamma)) retourner();
      if (micro()) { voix = Micro.voix(true); var b = oreille.pas(dt, voix); bruitM = b > 0.3 ? bruitM + dt : 0; if (bruitM > 0.28) picM = Math.max(picM, b); } else voix = 0;
      if (m.e === 'passe') passer(t); else if (tenus.haut || tenus.bas) { padH.lacher(); padB.lacher(); }
      if (m.e === 'soin') {
        var peut = !!cap && (m.soin !== 'ronde' || !!(Capteurs.gyro || Capteurs.boussole)); // une page rechargée retrouve ses capteurs un instant trop tard : on reprend le soin avec eux
        if (soinCle !== m.tour + m.soin || peut && !soinPeut && soin.p < 0.05) { soinCle = m.tour + m.soin; soinPeut = peut; soin = C.Soin(m.soin, peut); pencher = C.Penche(); tourne0 = Capteurs.tourne; file = []; sonSoin = 0; derniereNote = 0; }
        if (te > 0.5) { E = { p: 0, r: 0, z: 1, agite: cap ? Capteurs.agite : 0, tape: file.shift() || 0, tourne: Capteurs.tourne - tourne0, voix: micro() ? borne((voix - 0.04) / 0.62, 0, 1) : 0, doigt: doigt, touche: touche }; if (cap) { i = pencher(dt, Capteurs.beta, Capteurs.gamma, sens.lire()); E.p = i.p; E.r = i.r; E.z = C.haut(Capteurs.beta, Capteurs.gamma).z; } var a = soin.p, n = soin.v.n; soin.pas(dt, E); soin.mal.forEach(function (x) { fautes += x[0]; mal(x); }); bruiter(a, n, t); if (soin.p >= 1 && a < 1) envoyer(t, true); }
      } else { soin = m.e === 'fait' ? soin : null; if (m.e !== 'fait') soinCle = ''; }
      if (m.e === 'crise') { i = pencher(dt, Capteurs.beta, Capteurs.gamma, sens.lire()); note = bercer(te, cap && doigt === null ? borne(i.r / 18, -1, 1) : doigt ? borne((doigt.x - 50) / 40, -1, 1) : 0); if (te > G.BERCE.annonce - 0.25) { chanter = chanter || oreille.figer(); if (micro()) picV = Math.max(picV, chanter(voix)); } } else chanter = null;
      touche = null; envoyer(t);
    }
    // Le pouce du donneur en bas, celui du receveur en haut. Les deux ensemble un instant, puis l'un lâche. Qui l'a pris sans attendre l'a pris quand même.
    function passer(t) {
      var m = M(); if (pris === m.tour) return; var hautD = tenus.haut ? t - prisA.haut : 0, deux = tenus.haut && tenus.bas ? t - Math.max(prisA.haut, prisA.bas) : 0; passer.deux = Math.max(deux, passer.tour === m.tour ? passer.deux || 0 : 0); passer.tour = m.tour;
      if (!(tenus.haut && !tenus.bas && passer.deux > 0.45 || hautD > 1.5 || deux > 2.2)) return; pris = m.tour; Z.pris(); if (capteurs()) { sens.poser(!sens.lire()); retourner(); } envoyer(t, true);
    }
    function retourner() { berceau.classList.toggle('bm-envers', sens.lire()); pencher = C.Penche(); doigt = null; doigtId = null; }
    function mal(x) { if (x[1] === 'SCRATCH !') Z.scratch(); else Z.bebe(x[0] > 8 ? 'geint' : 'grogne'); el.classList.remove('bm-mal'); void el.offsetWidth; el.classList.add('bm-mal'); }
    function bruiter(a, n, t) { var k = soin.id, v = soin.v; if (k === 'rot' && v.n > (n || 0)) Z.tape(); if (k === 'mouche' && v.n > (n || 0)) Z.plop(); if (k === 'tetine' && v.n > (n || 0)) Z.plop(); if (k === 'manivelle' && v.bon) { sonSoin = Math.floor(Math.abs(v.a || 0) / (Math.PI / 2)); if (sonSoin !== derniereNote) { derniereNote = sonSoin; Z.lamelle(sonSoin); } } if (k === 'ventre' && v.e === 1 && Z.rare('ronron', 0.6)) Z.bebe('ronronne'); if (k === 'ventre' && v.e === 2 && a < 0.76 && Z.rare('ventre', 6)) Z.bon(); if ((k === 'caresse' || k === 'biberon') && v.bon && Z.rare('soupir', 3)) Z.bebe('soupir'); if (k === 'marche' && v.bon && Z.rare('pas', 0.62)) Z.tape(); void t; }

    // ----- la maison -----
    function monBruit() { var m = M(); return m ? m.bruits.filter(function (b) { return b.id === moi.id; })[0] || null : null; }
    function heureBruit(b) { var x = T && (T.b || []).filter(function (y) { return y[0] === b.n; })[0]; return x ? x[3] + maintenant() - (T.vuA || 0) : 0; }
    function pasGarde(dt, t, te) {
      var m = M(), b = m && !m.egare ? monBruit() : null; if (b) {
        if (calmeN !== b.n) { calmeN = b.n; calmer = C.Calmer(b.k); calmer.b = b; calmer.fini = false; Effets.vibrer('alerte'); Z.prevenir(); } var fort = heureBruit(b) > G.BRUIT.prevenir; if (fort && !calmer.fini) { if (!calmer.sonne) { calmer.sonne = true; Effets.vibrer('choc'); } Z.vacarme(b.k, b.k === 'radio' ? 0.35 + 0.65 * calmer.v.x : 1); }
        if (!calmer.fini) { calmer.pas(dt, { doigt: doigt, touche: touche }); if (calmer.claque) { claqueA = t; Z.claque(); } if (calmer.p >= 1) { calmer.fini = true; calmer.avant = !fort; calmeA = t; geste({ n: b.n }); Z.calme(); Effets.vibrer('bien'); } }
      } else if (calmer && t - calmeA > 1.8) calmer = null;
      if (m && m.e === 'crise') { var cap = capteurs(), i = pencher(dt, Capteurs.beta, Capteurs.gamma, false); note = bercer(te, doigtId !== null ? glisse : cap ? borne(i.r / 18, -1, 1) : 0); if (doigtId === null && !cap) glisse *= 0.95; if (t - noteA > 0.22) { noteA = t; api('/api/action', { type: 'jeu', v: { r: Math.round(note * 100) / 100 } }).catch(function () {}); } } else note = 0;
      touche = null;
    }

    // ----- à chaque image -----
    function tourner() {
      if (!vivant) return; requestAnimationFrame(tourner); var t = maintenant(), dt = Math.min(0.1, t - avant); if (document.hidden) return; avant = t; if (S.pause) { H.figer(true); return; } if (!M()) return; var te = H.lire(), m = M(), x = T ? T.x : 0; petit += ((m.e === 'passe' && pris !== m.tour ? 1 : m.e === 'crise' ? 0.4 : 0) - petit) * (1 - Math.exp(-dt / 0.12)); eveil += (x - eveil) * (1 - Math.exp(-dt / 0.25));
      if (S.phase === 'jeu') { if (aMoi()) pasBerceau(dt, t, te); else pasGarde(dt, t, te); reagir(m, te, t); }
      reprise.voir(S.phase !== 'jeu' || !!m.egare); if (S.phase === 'jeu' || S.phase === 'annonce') { if (aMoi()) { scene.image(t); mots(m, te, t); } else { sceneG.image(t); motsGarde(m, te, t); } }
    }
    // Les bruits du bébé sortent de son téléphone ; la berceuse aussi, s'il n'y a pas de télé pour la jouer.
    function reagir(m, te, t) {
      if (aMoi()) { var q = m.e === 'crise' || m.e === 'apres' ? 0 : G.humeur(eveil); if (q > humeur && q > 1) Z.bebe(q > 2 ? 'geint' : 'grogne'); if (q < 1 && m.e !== 'crise' && Z.rare('ronfle', 4.4)) Z.bebe('ronfle'); humeur = q; if (m.e === 'crise' && T && T.c < 55 && te > 0.6 && te < G.BERCE.annonce + 1) Z.pleurer(); if (m.e === 'crise' && !tele()) Z.berceuse(te, m.reveils, 1); if (!tele()) m.bruits.forEach(function (b) { var j = joueurDe(S, b.id); if (j && j.bot && heureBruit(b) > G.BRUIT.prevenir) Z.vacarme(b.k, 0.5); }); }
      if (m.e === 'crise' && sonore()) Musique.silence();
    }

    // ----- ce qu'on lit -----
    function mots(m, te) {
      var o = '', a = '', p = -1, v = m.visage.nom, coupe = capteurs(); eveilE.firstChild.style.transform = 'scaleX(' + borne(eveil / 100, 0, 1).toFixed(3) + ')'; var q = m.e === 'crise' ? 'rouge' : ['calme', 'moyen', 'fort', 'rouge'][G.humeur(eveil)]; if (eveilE.q !== q) { eveilE.q = q; eveilE.setAttribute('data-q', q); }
      ecrire(infos, G.heure(T ? T.h : 0)); if (m.egare) { o = 'On se reconnecte…'; } else if (m.e === 'souffle') { o = 'Ouf…'; a = 'Le prochain soin arrive.'; }
      else if (m.e === 'passe') { o = pris === m.tour ? 'C’est à toi, ' + nomDe(S, m.vers) + ' !' : 'Passe-le à ' + nomDe(S, m.vers); a = pris === m.tour ? '' : !tenus.haut && !tenus.bas && te > 1.2 ? 'Gardez toujours un pouce dessus !' : tenus.haut && tenus.bas ? passer.deux > 0.45 ? 'Lâche doucement…' : 'Ensemble…' : m.porteur && m.porteur !== m.vers ? 'Garde ton pouce sur ta patte.' : ''; if (m.aube) a = a || 'Le jour se lève : un câlin chacun.'; }
      else if (m.e === 'choix') { o = 'Que faire, ' + nomDe(S, m.porteur) + ' ?'; }
      else if (m.e === 'soin') { var I = G.SOINS[m.soin]; o = m.secret ? 'Garde le doigt sur son oreille, et chuchote :' : (soin ? soinPeut : coupe) || !I.auDoigt ? I.faire : I.auDoigt; a = m.secret ? '« ' + m.secret + ' »' : soin && te > 1.6 ? soin.dit : ''; p = soin ? soin.p : 0; }
      else if (m.e === 'fait' && m.bilan) { o = m.bilan.ok ? m.bilan.soin === 'rot' ? 'BUUURP !' : m.bilan.calme ? 'Tout en douceur !' : 'Bien joué !' : 'Tant pis, il a gigoté.'; a = 'La nuit avance de ' + minutes(m.bilan.gain) + '.'; }
      else if (m.e === 'crise') { o = te < G.BERCE.annonce ? 'IL OUVRE UN ŒIL !' : paroles(te); a = te < G.BERCE.annonce ? m.cause : note > 0.55 ? 'Oui, comme ça !' : coupe ? 'Berce-le, au rythme de la lune.' : 'Suis la lune du doigt.'; p = T ? T.c / 100 : 0; }
      else if (m.e === 'apres') { o = m.apres.ok ? v + ' se rendort…' : m.apres.doudous ? 'Un doudou de moins !' : 'Plus de doudou…'; a = m.apres.ok ? 'Bien chanté.' : m.apres.doudous ? 'Il l’a pris pour se consoler.' : ''; }
      else if (m.e === 'table') { o = T && T.p > 0.08 ? 'Chuuut…' : 'Pose-moi sur la table'; a = 'Plus personne ne touche, plus un bruit.'; p = T ? T.p : 0; } else if (m.e === 'aube') { o = 'Bonjour ' + v + ' !'; a = 'Il a dormi jusqu’au matin.'; }
      berceau.classList.toggle('bm-jour', m.e === 'aube' && te > 1.2); ecrire(ordre, o); ecrire(aide, a || ''); aide.classList.toggle('bm-secret', !!m.secret && m.e === 'soin'); montrer(barre, p >= 0); if (p >= 0) barre.firstChild.style.transform = 'scaleX(' + borne(p, 0, 1).toFixed(3) + ')';
      var passe = m.e === 'passe' && pris !== m.tour && !m.egare; berceau.classList.toggle('bm-passe', passe); montrer(padH, passe); montrer(padB, passe); if (passe) { ecrire(padH.lastChild, nomDe(S, m.vers) + ', prends-moi ici'); ecrire(padB.lastChild, m.porteur && m.porteur !== m.vers ? nomDe(S, m.porteur) + ', tiens-moi ici' : 'Tiens-moi ici'); padH.classList.toggle('bm-droit', !coupe); } montrer(cartes, m.e === 'choix');
      var tard = m.e === 'passe' && te > 14 && !tenus.haut && !m.egare; if (secours.tard !== tard) { secours.tard = tard; remplir(secours, tard ? h('button.secondaire', { type: 'button', onclick: function () { geste({ z: 1 }); } }, nomDe(S, m.vers) + ' n’est pas là') : null); }
    }
    function minutes(n) { n = Math.round(n / 5) * 5; return n >= 60 ? Math.floor(n / 60) + ' h' + (n % 60 ? ' ' + (n % 60 < 10 ? '0' : '') + n % 60 : '') : n + ' minutes'; }
    function paroles(te) { return G.PAROLES[Math.max(0, Math.floor((te - G.BERCE.annonce) / G.BERCE.periode)) % 4]; }
    function motsGarde(m, te, t) {
      var o = '', a = '', b = monBruit(), k = b ? b.k : m.taches[moi.id], F = k && G.BRUITS[k], crise = m.e === 'crise', alarme = b && calmer && !calmer.fini, fort = alarme && heureBruit(b) > G.BRUIT.prevenir;
      ecrire(ligne, phrase(S)); petite.firstChild.style.transform = 'scaleX(' + borne(crise ? 1 : eveil / 100, 0, 1).toFixed(3) + ')'; var q = crise ? 'rouge' : ['calme', 'moyen', 'fort', 'rouge'][G.humeur(eveil)]; if (petite.q !== q) { petite.q = q; petite.setAttribute('data-q', q); }
      if (m.egare) { o = 'Le berceau ne répond plus'; a = 'Rallume le téléphone ' + G.de(nomDe(S, m.berceau)) + '. Le bébé attend.'; }
      else if (crise) { o = te < G.BERCE.annonce ? 'IL OUVRE UN ŒIL !' : paroles(te); a = te < G.BERCE.annonce ? 'Debout ! On berce et on chante.' : note > 0.55 ? 'Oui, comme ça !' : capteurs() ? 'Penche ton téléphone avec la lune, et chante.' : 'Suis la lune du doigt, et chante.'; }
      else if (alarme) { o = fort ? F.fort : F.bientot; a = F.geste + (fort ? ' !' : ', avant que ça sonne.'); if (m.porteur === moi.id || m.e === 'passe' && m.vers === moi.id) a = 'Vite, quelqu’un d’autre : ' + F.geste.charAt(0).toLowerCase() + F.geste.slice(1) + ' !'; } else if (calmer && calmer.fini && t - calmeA < 1.8) { o = 'Chut…'; a = calmer.avant ? 'Il n’a rien entendu.' : t - claqueA < 2 ? 'Claquée, mais fermée.' : 'C’est calmé.'; }
      else if (m.e === 'apres') { o = m.apres.ok ? 'Il s’est rendormi' : m.apres.doudous ? 'Un doudou de moins !' : 'Plus de doudou…'; a = m.apres.ok ? 'Vous chantez bien.' : 'Il a hurlé pour réveiller tout le quartier.'; }
      else if (m.e === 'table') { o = 'Mains en l’air !'; a = 'Le bébé est sur la table. Plus un bruit.'; } else if (m.e === 'aube') { o = 'Bonjour, ' + m.visage.nom + ' !'; a = 'Vous avez tenu toute la nuit.'; }
      else if (m.e === 'passe' && m.vers === moi.id) { o = 'À toi ! Prends le bébé'; a = 'Pose ce téléphone sur la table, et ton pouce sur la patte du haut.'; } else if (m.porteur === moi.id && m.e !== 'passe') { o = 'Tu portes le bébé'; a = 'Laisse ce téléphone sur la table : les autres s’en occupent.'; }
      else if (m.suivant === moi.id && m.e !== 'passe') { o = 'Tu es la prochaine paire de bras'; a = F ? F.calme : ''; } else if (F) { o = F.calme; a = 'S’il bouge, fais-le taire avant qu’il réveille ' + m.visage.nom + '.'; if (/^(La|Ta)/.test(F.mon)) a = 'Si elle bouge, fais-la taire avant qu’elle réveille ' + m.visage.nom + '.'; }
      ecrire(titreG, o); ecrire(aideG, a); montrer(rail, crise); rail.firstChild.style.left = 50 + 38 * (doigtId !== null || !capteurs() ? glisse : borne(note, 0, 1) * G.lune(te)) + '%'; var c = crise ? 'crise' : fort ? 'fort' : alarme ? 'bientot' : 'calme'; if (garde.c !== c) { garde.c = c; garde.setAttribute('data-c', c); }
      var dd = garde.querySelector('.bm-dd'); if (dd.n !== m.doudous) { dd.n = m.doudous; remplir(dd, doudous(m.doudous)); }
    }

    // ----- ce qu'on dessine -----
    function peindre(c, l, h2, t) {
      var m = M(), te = H.lire(), f = cadre(l, h2), n = (T ? T.h : 0) / G.NUIT, e = etatBebe(S, T, te), aube = m.e === 'aube' ? D.lisse(te / 3) : 0; D.ciel(c, l, h2, n * 0.8, aube); D.etoiles(c, l, h2 * 0.55, 34, t, 1 - aube);
      if (m.e === 'crise') { var u = G.lune(te), R = l * 0.4, Y = h2 * 0.33, Q = R * 2.6, w0 = Math.asin(1 / 2.6); D.arc(c, l / 2, Y - Q, Q, Math.PI / 2 - w0, Math.PI / 2 + w0, 4, 'rgba(255,233,176,.25)'); D.lune(c, l / 2 + R * u, Y - Q + Math.sqrt(Q * Q - R * R * u * u), Math.min(l * 0.085, h2 * 0.048)); } else if (aube) D.soleil(c, l * 0.8, h2 * (0.5 - 0.23 * aube), l * 0.1, t); else if (m.e === 'choix' || m.e === 'souffle' || S.phase !== 'jeu') D.lune(c, l * (0.12 + 0.76 * n), h2 * (0.25 - 0.05 * Math.sin(Math.PI * n)), l * 0.055);
      c.save(); c.translate(f.x, f.y); c.scale(f.k, f.k); if (m.e === 'crise') { c.translate(50, 120); c.rotate(note * G.lune(te) * 0.09); c.translate(-50, -120); }
      if (soin && soin.id === 'ventre' && soin.v.e === 1) { c.translate(50, 50); c.rotate(Math.PI); c.translate(-50, -50); }
      var ok = m.e === 'fait' && m.bilan && m.bilan.ok; D.bebe(c, m.visage, { t: t, eveil: m.e === 'crise' ? 100 : eveil, crie: e.crie, content: Math.max(e.content, soin && soin.v.bon ? 0.8 : 0), gonfle: soin && soin.id === 'rot' ? soin.p * (ok ? 0 : 1) : 0, tetine: tetine && m.e !== 'crise' && (!soin || soin.id !== 'biberon'), sansBulle: m.e === 'soin' }); if (ok && m.bilan.soin === 'rot') { for (var i = 0; i < 4; i++) D.rond(c, 50 + i * 9 + te * 14, 66 - i * 7 - te * 10, borne(6 - te * 2, 0, 6) + i, 'rgba(214,240,190,' + borne(0.8 - te * 0.4, 0, 1) + ')'); }
      if (eveil < 40 && m.e !== 'crise' && m.e !== 'soin' && m.e !== 'aube' && !e.crie) D.ronfle(c, 78, 16, 1, t); if (soin && m.e === 'soin') D.accessoire(c, soin, t); c.restore();
      if (m.e === 'table' && T) { D.arc(c, l / 2, f.y + 48 * f.k, 56 * f.k, 0, Math.PI * 2, 8, 'rgba(255,255,255,.18)'); if (T.p > 0) D.arc(c, l / 2, f.y + 48 * f.k, 56 * f.k, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * T.p, 8, D.VERT); }
    }
    function peindreGarde(c, l, h2, t) {
      var m = M(), te = H.lire(), f = cadre(l, h2), k = m.taches[moi.id], b = monBruit(), e = etatBebe(S, T, te); c.clearRect(0, 0, l, h2); c.save(); c.translate(f.x, f.y); c.scale(f.k, f.k);
      if (m.e === 'crise' || m.e === 'apres' || m.e === 'table' || m.e === 'aube') {
        if (m.e === 'crise') { var u = G.lune(te); D.arc(c, 50, -113, 130, Math.PI / 2 - 0.33, Math.PI / 2 + 0.33, 1.2, 'rgba(255,233,176,.3)'); D.lune(c, 50 + 42 * u, 17 - 7 * u * u, 8); } else if (m.e === 'aube') D.soleil(c, 50, 24 - 6 * D.lisse(te / 3), 12, t);
        c.save(); c.beginPath(); c.rect(-40, 24, 180, 78); c.clip(); c.translate(14, 28); c.scale(0.72, 0.72); D.bebe(c, m.visage, { t: t, eveil: m.e === 'crise' ? 100 : eveil, crie: e.crie, content: e.content }); c.restore();
      } else if (!m.egare && (m.e === 'passe' && m.vers === moi.id || m.porteur === moi.id && m.e !== 'passe') && !b) { c.translate(8, 6); c.scale(0.84, 0.84); D.bebe(c, m.visage, { t: t, eveil: eveil, crie: 0 }); if (eveil < 40) D.ronfle(c, 78, 16, 1, t); }
      else if (k) { var a = b && calmer && !calmer.fini, fort = a && heureBruit(b) > G.BRUIT.prevenir, q = t - claqueA < 0.3 ? Math.sin(t * 90) * 1.5 : 0; c.translate(q, 0); D.chose(c, b ? b.k : k, { t: t, fort: fort ? 1 : a ? 0.5 : 0, p: calmer ? calmer.p : 0, v: a ? calmer.v : null }); if (!a) D.ronfle(c, 74, 26, 0.9, t); }
      c.restore();
    }

    // ----- les cartes -----
    function besoins() { var m = M(); return m && (S.phase === 'annonce' || S.phase === 'jeu' || S.phase === 'bilan' && !(S.resultat && S.resultat.final)) ? aMoi() ? ['mouvement', 'micro'] : ['mouvement'] : []; }
    // En pleine nuit, le bouton ne redemande le micro que s'il marchait avant : sans lui, on joue très bien.
    Reprise.suivre(function () { return S.phase !== 'jeu' || !aMoi() ? [] : besoins().filter(function (q) { return q !== 'micro' || Reprise.dit.micro === true; }); });
    function pretes() { ouvrirSon(); return Reprise.demander(besoins()); }
    function comprendre(t) { return h('button.principal', { type: 'button', onclick: function (e) { var b = e.currentTarget; b.disabled = true; b.textContent = 'Réponds « Autoriser »'; pretes().then(function () { pretDit = S.cle; sait = ''; if (aMoi()) direSait(maintenant()); agir({ type: 'pret' }); cle = ''; carte(); }); } }, t); }
    function attendus() { var l = S.joueurs.filter(function (j) { return !j.bot && j.connecte && !j.pret && j.id !== moi.id; }); return h('p.bm-ok', {}, h('b', {}, '✓ Prêt !'), l.length ? ' On attend ' + (l.length > 3 ? l.length + ' joueurs' : l.map(function (j) { return j.nom; }).join(l.length === 2 ? ' et ' : ', ')) + '.' : ' C’est parti…'); }
    function couvrir() {
      var m = M(), r = S.resultat, l = r && r.lignes && r.lignes[moi.id];
      if (S.phase === 'annonce') {
        if (jePret()) return h('div.bm-carte', {}, h('h1', {}, m.visage.nom + ' dort…'), attendus(), h('p', {}, aMoi() ? 'Ton téléphone est le berceau. Tiens-le doucement : c’est parti dès que tout le monde est prêt.' : 'Le berceau est le téléphone ' + G.de(nomDe(S, m.berceau)) + '.'));
        if (aMoi()) return h('div.bm-carte', {}, h('p.bm-sur', {}, 'Ton téléphone est le berceau'), h('h1', {}, m.visage.nom + ' dort dedans'), h('p', {}, 'Il va passer de main en main toute la nuit. Il ne montrera rien d’autre que le bébé.'), h('ul.bm-conseils', {}, h('li', {}, '🔕 Mets-le en mode « Ne pas déranger ».'), h('li', {}, '🔋 Garde un peu de batterie, et le son ouvert.'), h('li', {}, '🎙️ Son micro écoute la pièce pour savoir s’il y a du bruit. Rien n’est enregistré.')), comprendre('J’ai compris'));
        return h('div.bm-carte', {}, h('p.bm-sur', {}, 'Le berceau : le téléphone ' + G.de(nomDe(S, m.berceau))), h('h1', {}, 'Ne le réveillez pas'), regles(), comprendre('J’ai compris'), h('button.lien', { type: 'button', onclick: function () { geste({ q: 1 }); } }, 'Plutôt mon téléphone comme berceau'));
      }
      if (S.phase === 'bilan' && r && r.final) { var L = r.medailles.filter(function (x) { return x.id === moi.id; }); return h('div.bm-carte', {}, h('h1', {}, r.titre), h('p', {}, r.sousTitre), r.record ? h('p.bm-or', {}, '🏅 Votre nuit la plus calme ! Avant : ' + pluriel(r.record, 'réveil')) : null, aMoi() || !tele() ? medailles(r.medailles, S) : L.length ? medailles(L, S) : l ? h('p.bm-toi', {}, 'Toi, tu ' + tutoyer(l.texte) + '.') : null, aMoi() || !tele() ? verres(S) : null, offrir(), suite('Voir la fin')); }
      if (S.phase === 'bilan' && r) return h('div.bm-carte', {}, h('p.bm-sur', {}, r.titre), h('h1', {}, r.suite.nom), h('p', {}, r.suite.texte), r.causes.length ? h('ul.bm-causes', {}, r.causes.map(function (x) { return h('li', {}, '👁️ ' + x.texte); })) : h('p.bm-or', {}, 'Pas un seul réveil : bravo !'), h('div.bm-rang', {}, doudous(r.doudous), h('span', {}, r.sousTitre)), aMoi() || !tele() ? verres(S) : null, aMoi() ? suite('La nuit continue') : jePret() ? attendus() : h('p.note', {}, 'La nuit continue dès que le berceau est prêt.'));
      if (S.phase === 'fin') { var c = (S.classement || []).filter(function (x) { return x.id === moi.id; })[0]; return h('div.bm-carte', {}, h('h1', {}, S.sauve ? 'La nuit est finie !' : 'Personne n’a dormi'), h('p', {}, S.sauve ? 'Tout le monde a gagné. Au lit, maintenant.' : 'Il a hurlé plus fort que vous. Une revanche, dès qu’il bâille ?'), c ? h('p.bm-toi', {}, 'Toi, tu ' + tutoyer(c.lecon) + '.') : null, S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, S.sauve ? 'Rejouer' : 'Revanche') : h('p.attente', {}, 'L’hôte peut relancer une nuit.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); }
      return null;
    }
    function suite(t) { return jePret() ? attendus() : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; pretes(); pretDit = S.cle; agir({ type: 'pret' }); cle = ''; carte(); } }, t); }
    function tutoyer(t) { return String(t).replace(/^a /, 'as '); }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + nomDe(S, o.cible) + '.');
      return h('div.don', {}, h('b', {}, '🎁 Personne n’a mieux soigné ce bébé : tu offres une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('La nuit', h('div', {}, S.phase === 'jeu' ? h('button.principal', { type: 'button', onclick: function () { outils.fermer(); Pause.demander(true); } }, 'Mettre en pause') : null, regles(), hote ? [h('label', {}, 'Le bruit de la pièce'), outils.rang([{ v: true, t: 'Le réveille' }, { v: false, t: 'Ne compte pas' }], S.bebe.oreille, function (v) { agir({ type: 'regler', oreille: v }); outils.fermer(); }), outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; })] : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran de la personne, sauf sur le berceau : il est peut-être dans d'autres mains.
    function trinquer() {
      var v = S.phase === 'bilan' && !aMoi() && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n && plein.boit === v.boit) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function (x) { x.currentTarget.disabled = true; agir({ type: 'echanger', n: v.n }); } }, 'Plutôt un gage') : null);
      plein.n = v.n; plein.boit = v.boit; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function carte() {
      var j = joueurDe(S, moi.id), q = [S.phase, S.phase === 'jeu' ? '' : S.cle, jePret(), aMoi(), S.monde && S.monde.berceau, S.phase === 'annonce' ? S.joueurs.filter(function (x) { return x.pret; }).length : S.phase === 'fin' ? JSON.stringify(S.classement) : S.phase === 'bilan' ? JSON.stringify([S.offre, S.verres, S.joueurs.filter(function (x) { return x.pret; }).length]) : '', !!(j && j.pret)].join('|'); if (q === cle) return;
      var meme = cle.split('|').slice(0, 2).join() === q.split('|').slice(0, 2).join(), haut = meme ? voile.scrollTop : 0; cle = q; var x = coller(couvrir()); if (x && meme) x.classList.add('bm-meme'); voile.style.display = x ? '' : 'none'; el.classList.toggle('bm-repos', !!x); remplir(voile, x); voile.scrollTop = haut;
    }
    // Un nouveau moment de la nuit : les cartes du choix, les sons, et le téléphone qui change de rôle.
    function moment() {
      var m = M(), q = m ? [m.e, m.tour, m.reveils, m.egare, m.berceau, S.phase].join('|') : ''; if (q === cleM) return; var e0 = cleM.split('|')[0], neuf = !!cleM; cleM = q; if (!m || S.phase !== 'jeu') return; bercer = C.Berceur(); pencher = C.Penche(); note = 0; chanter = null; glisse = 0;
      if (aMoi()) {
        if (m.e === 'choix') { choisi = null; remplir(cartes, m.cartes.map(function (c, i) { var I = G.SOINS[c.k], b = h('button.bm-choix' + (i ? '.bm-ose' : ''), { type: 'button', onclick: function () { if (choisi !== null) return; choisi = i; b.classList.add('bm-pris'); geste({ c: i, s: m.tour }); } }, h('span', {}, I.icone), h('b', {}, I.nom), h('small', {}, i ? 'Osé : il gigote' : 'Doux : il se calme'), h('em', {}, '+ ' + minutes(c.gain))); return b; })); }
        if (neuf && e0 !== m.e) { if (m.e === 'fait' && m.bilan) { if (m.bilan.ok) { if (m.bilan.soin === 'rot') Z.bebe('rot'); else { Z.bon(); if (m.bilan.soin === 'ventre' || m.bilan.soin === 'caresse') Z.bebe('rit'); } } else Z.rate(); tetine = m.bilan.ok && m.bilan.soin === 'tetine'; } if (m.e === 'crise') { Z.oeil(); tetine = false; } if (m.e === 'apres') { if (m.apres.ok) Z.rendort(); else Z.hurle(); } if (m.e === 'aube') { if (!tele()) Z.soleil(); Z.bebe('rit'); } }
      } else { if (neuf && m.e === 'crise' && e0 !== 'crise') Effets.vibrer('peur'); if (neuf && m.e === 'passe' && m.vers === moi.id) Effets.vibrer('alerte'); if (m.e === 'apres') Effets.vibrer(m.apres.ok ? 'bien' : 'rate'); }
      remplir(secoursG, m.egare && !aMoi() ? h('button.principal', { type: 'button', onclick: function () { pretes(); ouvrirSon(); Reprise.demander(['mouvement', 'micro']).then(function () { geste({ q: 1 }); }); } }, 'Continuer sur mon téléphone') : null); secours.tard = null;
    }
    function role() { var b = aMoi(), ici = !!M() && S.phase !== 'fin'; montrer(berceau, b && ici); montrer(garde, !b && ici); if (b && !cache.parentNode) el.appendChild(cache); if (!b && cache.parentNode) cache.remove(); el.classList.toggle('bm-est-berceau', b); }
    voile.style.display = 'none'; avant = maintenant(); requestAnimationFrame(tourner);
    return { el: el, essai: function () { return { soin: soin, T: T, sens: sens.lire(), calmer: calmer, note: note, voix: voix, pris: pris, ou: function (x, y) { var r = (aMoi() ? scene : sceneG).el.getBoundingClientRect(), f = cadre(r.width, r.height); x = f.x + x * f.k; y = f.y + y * f.k; if (aMoi() && sens.lire()) { x = r.width - x; y = r.height - y; } return [r.left + x, r.top + y]; } }; },
      trame: function (t) { t.vuA = maintenant(); T = t; H.recevoir(t.e + t.n, t.te); },
      fin: function () { vivant = false; Reprise.suivre(null); if (sonIci && !sonore()) Son.actif = false; if (Micro.flux || Micro.attend) Micro.fermer(); outils.fermer(); if (plein) plein.remove(); window.removeEventListener('devicemotion', mouvement); ['touchstart', 'touchend', 'touchcancel'].forEach(function (n) { window.removeEventListener(n, compterDoigts, { capture: true }); }); },
      maj: function (s, l) { S = s; if (l) live = l; if (s.monde) { var t = s.monde.trame; t.vuA = maintenant(); if (!T || s.monde.e !== T.e || t.n !== T.n || s.pause) T = t; else T.b = t.b; H.recevoir(t.e + t.n, t.te); H.figer(s.pause); } el.setAttribute('data-p', s.phase); role(); moment(); carte(); trinquer(); } };
  }

  // ---------- télé ----------
  var L = 1280, HT = 720,  PAPIERS = [['#3c5f86', '#4a7099'], ['#7a4f7c', '#8b5f8d'], ['#8a5b48', '#9b6b57'], ['#3f7168', '#4e8278'], ['#6b5a9c', '#7b6aac'], ['#8a6f3f', '#9a7f4f']];
  // Celle du bébé au milieu, plus étroite quand il faut loger beaucoup de monde. Une chambre par joueur de chaque côté : une colonne jusqu'à six, deux au-delà.
  function chambreBebe(n) { return n > 6 ? { x: 392, y: 150, l: 496, h: 420 } : { x: 344, y: 150, l: 592, h: 420 }; }
  function plan(n) { var cols = n > 6 ? 2 : 1, B = chambreBebe(n), g = Math.ceil(n / 2), R = [], i; for (i = 0; i < n; i++) { var gauche = i < g, k = gauche ? i : i - g, nb = gauche ? g : n - g, rangs = Math.ceil(nb / cols), lg = (B.x - 48) / cols, ht = 420 / rangs, c = k % cols, r = Math.floor(k / cols); R.push({ x: (gauche ? 40 : B.x + B.l + 8) + c * lg + 4, y: 150 + r * ht + 4, l: lg - 8, h: ht - 8 }); } return R; }
  function tele(s0, live) {
    var S = s0, T = null, H = Horloge(), eveil = 0, avant = maintenant(), vivant = true, cle = '', cleM = '', fond = null, fondCle = '', scores = {}, flash = {};
    var toile = D.Toile('bm-maison', peindre, 1920), ordre = h('p.bm-t-ordre'), chant = h('p.bm-t-chant'), voile = h('div.bm-t-voile'), el = h('main.tv.bm-tv', {}, toile.el, h('header', {}, h('span.logo', {}, 'LAIP')), chant, ordre, voile);
    function volume() { return Son.actif; }
    function peindreFond(c, k, e) {
      var n = S.joueurs.length, R = plan(n), m = S.monde, i; c.setTransform(k * e, 0, 0, k * e, 0, 0); c.clearRect(0, 0, L, HT);
      c.beginPath(); c.moveTo(4, 152); c.lineTo(600, 14); c.quadraticCurveTo(640, 4, 680, 14); c.lineTo(1276, 152); c.closePath(); c.fillStyle = '#5a3350'; c.fill(); c.beginPath(); c.moveTo(60, 150); c.lineTo(640, 24); c.lineTo(1220, 150); c.closePath(); c.fillStyle = '#6f4262'; c.fill(); D.boite(c, 26, 142, 1228, 578, 10, '#4a2c48');
      for (i = 0; i < 9; i++) D.trait(c, [120 + i * 130, 143, 176 + i * 116, 143], 3, '#7f4e70');
      var B = chambreBebe(n); D.boite(c, B.x, B.y, B.l, B.h, 14, '#35468c'); c.save(); D.boite(c, B.x, B.y, B.l, B.h, 14); c.clip(); for (i = 0; i < 60; i++) { var x = B.x + 24 + (i % 12) * 52 + (Math.floor(i / 12) % 2) * 26, y = B.y + 30 + Math.floor(i / 12) * 62; if (i % 2) D.etoile(c, x, y, 5, '#42559f'); else D.rond(c, x, y, 4, '#42559f'); } c.fillStyle = '#6d4a63'; c.fillRect(B.x, B.y + B.h - 62, B.l, 62); D.ovale(c, 640, B.y + B.h - 26, 236, 26, '#8f5f78'); c.restore();
      D.boite(c, B.x + 26, B.y + 104, 122, 10, 4, '#a9683c');
      S.joueurs.forEach(function (j, q) { var r = R[q], P = PAPIERS[q % 6], b = m && m.taches[j.id]; D.boite(c, r.x, r.y, r.l, r.h, 10, P[0]); c.save(); D.boite(c, r.x, r.y, r.l, r.h, 10); c.clip(); for (var z = 0; z < r.l; z += 26) { c.fillStyle = P[1]; c.fillRect(r.x + z, r.y, 13, r.h); } c.fillStyle = 'rgba(30,18,50,.35)'; c.fillRect(r.x, r.y + r.h - 34, r.l, 34); c.restore(); if (b) { c.save(); poserChose(c, r, 0); D.chose(c, b, { t: 1, fort: 0, p: 0, v: null }); c.restore(); } c.save(); D.boite(c, r.x, r.y, r.l, r.h, 10); c.clip(); c.fillStyle = 'rgba(17,16,52,.34)'; c.fillRect(r.x, r.y, r.l, r.h); c.restore(); etiquette(c, j, r, false); });
    }
    function poserChose(c, r, s) { var u = Math.min(r.h - 44, r.l * 0.72) / 100; c.translate(r.x + s + r.l / 2 - 50 * u + (r.l > 200 ? r.h < 200 ? 34 : 0 : 12), r.y + (r.h - 38 - 100 * u) / 2); c.scale(u, u); }
    // Dans une petite chambre, le pion monte dans le coin et le nom prend toute la largeur.
    function etiquette(c, j, r, vif) { var large = r.l > 200, g = large ? 27 : 21, x = r.x + 6 + g, y = large ? r.y + r.h - 4 - g : r.y + 6 + g; c.globalAlpha = j.connecte || j.bot ? 1 : 0.45; D.rond(c, x, y, g, j.couleur); D.rond(c, x, y, g - 3, vif ? '#fff6e2' : '#201a48'); D.texte(c, j.emoji, x, y + 1, g * 1.12, '#fff', { emoji: true }); D.texte(c, j.nom, large ? x + g + 7 : r.x + 8, r.y + r.h - 16, 26, vif ? D.LUNE : '#fff', { align: 'left', max: large ? r.l - 2 * g - 22 : r.l - 14, bord: 5 }); c.globalAlpha = 1; }
    function peindre(c, l, h2, t) {
      var m = S.monde, te = H.lire(), k = Math.min(l / L, h2 / HT), e = toile.el.width / l, n = T ? T.h / G.NUIT : 0, fini = S.phase === 'fin' || S.phase === 'bilan' && S.sauve !== null, aube = m && m.e === 'aube' ? D.lisse(te / 4) : fini && S.sauve ? 1 : 0; D.ciel(c, l, h2, n * 0.8, aube); D.etoiles(c, l, h2 * 0.3, 60, t, 1 - aube); c.save(); c.translate((l - L * k) / 2, (h2 - HT * k) / 2); c.scale(k, k);
      var lx = 70 + 1140 * n, ly = 118 - 92 * Math.sin(Math.PI * n); if (aube) D.soleil(c, 1130, 130 - 62 * aube, 40, t); else D.lune(c, lx, ly, 34); if (!m) { grand(c, t, 1); c.restore(); return; }
      var q = [Math.round(l), Math.round(h2), e, S.joueurs.map(function (j) { return j.id + j.nom + j.emoji + j.connecte + (m.taches[j.id] || ''); }).join()].join('|'); if (q !== fondCle) { fondCle = q; fond = fond || document.createElement('canvas'); fond.width = Math.round(L * k * e); fond.height = Math.round(HT * k * e); peindreFond(fond.getContext('2d'), k, e); } c.drawImage(fond, 0, 0, L, HT); peindre.k = k;
      D.texte(c, G.heure(T ? T.h : 0), 640, 100, 62, D.LUNE, { bord: 10, encre: '#3b2138' });
      // Les chambres : celle de qui porte le bébé, et celles où ça sonne.
      var R = plan(S.joueurs.length); S.joueurs.forEach(function (j, i) { var r = R[i], b = m.bruits.filter(function (x) { return x.id === j.id; })[0], porte = m.e === 'passe' ? m.vers === j.id : m.porteur === j.id; if (flash[j.id] && t - flash[j.id] < 0.9 && !b) { c.globalAlpha = 1 - (t - flash[j.id]) / 0.9; D.boite(c, r.x, r.y, r.l, r.h, 10); c.lineWidth = 8; c.strokeStyle = D.VERT; c.stroke(); c.globalAlpha = 1; } if (b) chambre(c, j, r, b, t); else if (porte && S.phase === 'jeu') { D.boite(c, r.x, r.y, r.l, r.h, 10); c.lineWidth = 6; c.strokeStyle = j.couleur; c.stroke(); } });
      bebe(c, m, te, t); if (m.e === 'crise' && S.phase === 'jeu') crise(c, m, te, t); c.restore();
    }
    function heureBruit(b) { var x = T && (T.b || []).filter(function (y) { return y[0] === b.n; })[0]; return x ? x[3] + maintenant() - (T.vuA || 0) : 0; }
    function chambre(c, j, r, b, t) { var fort = heureBruit(b) > G.BRUIT.prevenir, s = fort ? Math.sin(t * 40) * 2 : 0; D.boite(c, r.x + s, r.y, r.l, r.h, 10, fort ? '#ffcf6a' : '#5d6bb5'); c.save(); poserChose(c, r, s); D.chose(c, b.k, { t: t, fort: fort ? 1 : 0.5, p: 0, v: null }); c.restore(); D.boite(c, r.x + s, r.y, r.l, r.h, 10); c.lineWidth = 7; c.strokeStyle = fort ? D.ROUGE : '#ffd27a'; c.stroke(); etiquette(c, j, r, !fort); if (fort) D.texte(c, '!', r.x + r.l - 22, r.y + 28, 46, D.ROUGE, { bord: 8, encre: '#fff' }); }
    function bebe(c, m, te, t) {
      var B = chambreBebe(S.joueurs.length), e = etatBebe(S, T, te), k = 2.75, ox = 640 - 50 * k, oy = 196, j = joueurDe(S, m.porteur), i, q = eveil, bal = m.e === 'passe' ? Math.sin(te * 2) * 6 : Math.sin(t * 0.9) * 2; for (i = 0; i < 3; i++) D.doudou(c, i, B.x + 50 + i * 38, B.y + 84, 1.5, i < m.doudous, t);
      c.save(); D.boite(c, B.x, B.y, B.l, B.h, 14); c.clip(); c.translate(bal, 0); c.save(); c.translate(ox, oy); c.scale(k, k); D.bebe(c, m.visage, { t: t, eveil: m.e === 'crise' ? 100 : q, crie: e.crie, content: e.content }); if (q < 45 && !e.crie && m.e !== 'aube') D.ronfle(c, 80, 14, 1.15, t); if (m.e === 'soin') { D.boite(c, 86, 24, 34, 34, 11, 'rgba(255,255,255,.92)'); D.texte(c, G.SOINS[m.soin].icone, 103, 42, 21, '#fff', { emoji: true }); D.arc(c, 103, 41, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (T ? T.p : 0), 3.4, D.VERT); } c.restore();
      // le panier, et les deux mains de qui le porte
      c.beginPath(); c.moveTo(640 - 214, 462); c.quadraticCurveTo(640, 496, 640 + 214, 462); c.lineTo(640 + 176, 548); c.quadraticCurveTo(640, 572, 640 - 176, 548); c.closePath(); c.fillStyle = '#c98a4f'; c.fill(); c.save(); c.clip(); for (i = 0; i < 14; i++) D.trait(c, [440 + i * 31, 455, 452 + i * 29, 575], 4, '#a96e39'); for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(420, 488 + i * 26); c.quadraticCurveTo(640, 522 + i * 26, 860, 488 + i * 26); c.lineWidth = 5; c.strokeStyle = '#e0a868'; c.stroke(); } c.restore(); c.beginPath(); c.moveTo(640 - 220, 460); c.quadraticCurveTo(640, 494, 640 + 220, 460); c.lineWidth = 14; c.lineCap = 'round'; c.strokeStyle = '#e8b577'; c.stroke();
      if (j && m.e !== 'table' && m.e !== 'aube') { [-1, 1].forEach(function (s) { c.save(); c.translate(640 + s * 212, 498); D.trait(c, [s * 90, 70, s * 6, 6], 30, j.couleur); D.ovale(c, 0, 0, 23, 27, '#ffd9b8'); for (i = 0; i < 3; i++) D.ovale(c, -s * 15, -12 + i * 13, 13, 6.4, '#ffd9b8'); c.restore(); }); D.rond(c, 640, 524, 38, j.couleur); D.rond(c, 640, 524, 32, '#fff6e2'); D.texte(c, j.emoji, 640, 527, 40, '#fff', { emoji: true }); } c.restore();
      if (m.e === 'passe') { var v = joueurDe(S, m.vers); if (v) { var a = (te * 1.2) % 1; D.texte(c, '➜', 738 + a * 22, 420, 56, D.LUNE, { bord: 9 }); D.rond(c, 836, 418, 46, v.couleur); D.rond(c, 836, 418, 39, '#fff6e2'); D.texte(c, v.emoji, 836, 421, 48, '#fff', { emoji: true }); } }
      // son sommeil
      var x0 = 392, l = 496, y = 588, col = ['#7be0a4', '#ffd27a', '#ff9f5c', '#ff6b5e'][G.humeur(q)], w = m.e === 'crise' ? 100 : q; D.boite(c, x0 - 44, y - 8, l + 88, 40, 20, 'rgba(22,16,48,.92)'); D.boite(c, x0, y, l, 24, 12, '#39326c'); if (w > 1) D.boite(c, x0, y, Math.max(24, l * w / 100), 24, 12, col); [30, 55, 80].forEach(function (p) { D.trait(c, [x0 + l * p / 100, y + 5, x0 + l * p / 100, y + 19], 3, 'rgba(20,14,46,.55)'); }); D.texte(c, '💤', x0 - 22, y + 13, 24, '#fff', { emoji: true }); D.texte(c, '👁️', x0 + l + 22, y + 13, 25, '#fff', { emoji: true });
    }
    // Il hurle : la chambre prend toute la télé, la lune donne le rythme, et chacun voit s'il est dedans.
    function crise(c, m, te, t) {
      var a = D.lisse(te * 2.4), e = etatBebe(S, T, te), u = G.lune(te), k = 3.3, n = S.joueurs.length, p = Math.min(92, 1120 / n); c.save(); c.globalAlpha = a; c.fillStyle = '#241c55'; c.fillRect(-400, -200, L + 800, HT + 400); D.etoiles(c, L, HT * 0.6, 50, t, 0.8); D.arc(c, 640, -1288, 1400, Math.PI / 2 - 0.31, Math.PI / 2 + 0.31, 6, 'rgba(255,233,176,.28)'); var x = 640 + 420 * u; D.lune(c, x, -1288 + Math.sqrt(1400 * 1400 - 420 * 420 * u * u), 50); c.save(); c.translate(640 - 50 * k, 150); c.translate(50 * k, 110 * k); c.rotate((T ? T.co : 0) * u * 0.07); c.translate(-50 * k, -110 * k); c.scale(k, k); D.bebe(c, m.visage, { t: t, eveil: 100, crie: Math.max(0.12, e.crie) }); c.restore();
      c.fillStyle = 'rgba(24,17,58,.94)'; c.fillRect(-400, 520, L + 800, 400); S.joueurs.forEach(function (j, i) { var s = scores[j.id] || 0, y = 612, X = 640 + (i - (n - 1) / 2) * p + 24 * u * s; D.rond(c, X, y, p * 0.4, s > 0.5 ? D.VERT : j.couleur); D.rond(c, X, y, p * 0.4 - 5, '#fff6e2'); D.texte(c, j.emoji, X, y + 2, p * 0.42, '#fff', { emoji: true }); }); D.boite(c, 240, 534, 800, 24, 12, '#39326c'); if (T && T.c > 1) D.boite(c, 240, 534, Math.max(24, 8 * T.c), 24, 12, D.VERT); D.texte(c, '👁️', 210, 547, 32, '#fff', { emoji: true }); D.texte(c, '💤', 1072, 547, 32, '#fff', { emoji: true }); c.restore();
    }
    function grand(c, t, k2) { var V = S.dormeur || { couleur: 0, cornes: 0, yeux: 2, taches: 1, dent: 0 }, k = 3.9 * k2; c.save(); c.translate(222 - 50 * k, 190); c.scale(k, k); D.bebe(c, V, { t: t, eveil: S.sauve === false ? 100 : 5, crie: S.sauve === false ? 0.9 : 0, content: 1 }); c.restore(); }
    function mots(te) {
      var m = S.monde, o = '', p = ''; if (S.phase === 'jeu' && m) { var b = m.bruits.filter(function (x) { return heureBruit(x) > G.BRUIT.prevenir; })[0]; if (m.egare) o = 'Rallumez le téléphone ' + G.de(nomDe(S, m.berceau)); else if (m.e === 'crise') { o = te < G.BERCE.annonce ? '' : ''; p = te < G.BERCE.annonce ? 'IL OUVRE UN ŒIL !' : G.PAROLES[Math.max(0, Math.floor((te - G.BERCE.annonce) / G.BERCE.periode)) % 4]; } else if (b && m.e !== 'apres') o = G.BRUITS[b.k].fort.replace(/^(Ton|Ta) (\S+)/, function (x, a, w) { return (/^[aeiou]/.test(w) ? 'L’' : a === 'Ta' ? 'La ' : 'Le ') + w + ' ' + G.de(nomDe(S, b.id)); }); else if (m.e === 'passe') o = 'Passez-le à ' + nomDe(S, m.vers) + (m.aube ? ' : le jour se lève !' : ''); else if (m.e === 'apres' && m.apres.ok) o = 'Il s’est rendormi. Chut…'; else o = phrase(S); }
      ecrire(ordre, o); montrer(ordre, !!o); ecrire(chant, p); montrer(chant, !!p); chant.classList.toggle('bm-cri', p === 'IL OUVRE UN ŒIL !'); if (p && p === 'IL OUVRE UN ŒIL !' && m.cause) { ecrire(ordre, m.cause); montrer(ordre, true); } else if (p) { ecrire(ordre, 'Tous debout : bercez avec la lune, et chantez !'); montrer(ordre, true); } ordre.classList.toggle('bm-bas', !p); ordre.classList.toggle('bm-long', ordre.textContent.length > 42);
    }
    function tourner() { if (!vivant) return; requestAnimationFrame(tourner); var t = maintenant(), dt = Math.min(0.1, t - avant); avant = t; if (document.hidden) return; if (S.pause) { H.figer(true); return; } var m = S.monde, te = H.lire(); eveil += ((T ? T.x : 0) - eveil) * (1 - Math.exp(-dt / 0.3)); if (m && m.e === 'crise') S.joueurs.forEach(function (j) { var v = T && T.co || 0; scores[j.id] = (scores[j.id] || 0) + ((T && T.s && T.s[j.id] !== undefined ? T.s[j.id] : v) - (scores[j.id] || 0)) * Math.min(1, dt * 4); }); toile.image(t); mots(te); if (volume() && m && S.phase === 'jeu') { if (m.e === 'crise') { Musique.silence(); Z.berceuse(te, m.reveils, 1); if (te > 0.5 && te < G.BERCE.annonce) Z.pleurer(); } m.bruits.forEach(function (b) { var j = joueurDe(S, b.id); if (j && j.bot && heureBruit(b) > G.BRUIT.prevenir) Z.vacarme(b.k, 0.55); }); } }
    function lignes(l) { return h('ul.bm-t-lignes' + (l.length > 6 ? '.bm-large' : ''), {}, l); }
    function carte() {
      var r = S.resultat, m = S.monde; if (S.phase === 'annonce') return h('div.bm-t-carte', {}, h('h1', {}, m.visage.nom + ' s’est endormi'), h('p.bm-t-gros', {}, 'Il dort dans le téléphone ' + G.de(nomDe(S, m.berceau)) + '. Passez-le de main en main jusqu’à 7 h, sans le réveiller.'), h('ul.bm-t-regles', {}, [['🤲', 'Un pouce dessus, toujours'], ['🍼', 'Un soin chacun son tour'], ['🐶', 'Les autres font taire la maison'], ['🌙', 'S’il ouvre un œil : debout, on berce et on chante']].map(function (x) { return h('li', {}, h('span', {}, x[0]), x[1]); })), h('div.bm-prets', {}, S.joueurs.map(function (j) { return h('span.pion' + (j.pret || j.bot ? '.bm-ok' : ''), { style: '--c:' + j.couleur }, j.emoji); })));
      if (S.phase === 'bilan' && r.final) return h('div.bm-t-carte', {}, h('h1', {}, r.titre), h('p.bm-t-gros', {}, r.sousTitre), r.record ? h('p.bm-t-or', {}, '🏅 Nuit la plus calme ! Avant : ' + pluriel(r.record, 'réveil')) : r.meilleur !== null && r.gagne ? h('p', {}, 'Votre meilleure nuit : ' + (r.meilleur ? pluriel(r.meilleur, 'réveil') : 'aucun réveil') + '.') : null, medailles(r.medailles, S), verres(S));
      if (S.phase === 'bilan') return h('div.bm-t-carte', {}, h('p.bm-t-sur', {}, r.titre), h('h1', {}, r.suite.nom), h('p.bm-t-gros', {}, r.suite.texte), r.causes.length ? lignes(r.causes.map(function (x) { var j = joueurDe(S, x.id); return h('li', {}, j ? jetonJoueur(j) : h('span.pion', { style: '--c:#8a86b0' }, '👁️'), h('span', {}, x.texte)); })) : h('p.bm-t-or', {}, 'Pas un seul réveil : bravo !'), verres(S));
      if (S.phase === 'fin') return h('div.bm-t-carte.podium', {}, h('h1', {}, S.sauve ? 'Tout le monde a gagné !' : 'Personne n’a dormi'), lignes(S.classement.map(function (c) { return h('li', {}, h('span.pion', { style: '--c:' + c.couleur }, c.emoji), h('b', {}, c.nom), h('span', {}, c.lecon)); }))); return null;
    }
    function tenir(e) { if (e) requestAnimationFrame(function () { ['bm-serre', 'bm-court'].forEach(function (c) { if (e.scrollHeight > e.clientHeight + 2) e.classList.add(c); }); }); return e; }
    requestAnimationFrame(tourner);
    return { el: el, fin: function () { vivant = false; },
      trame: function (t) { t.vuA = maintenant(); T = t; H.recevoir(t.e + t.n, t.te); (t.ev || []).forEach(function (v) { if (v[0] === 'calme') flash[v[1]] = maintenant(); if (v[0] === 'soleil' && volume()) Z.soleil(); if (v[0] === 'oeil' && volume()) Z.oeil(); if (v[0] === 'rendort' && volume()) Z.rendort(); if (v[0] === 'hurle' && volume()) Z.hurle(); }); },
      maj: function (s) { S = s; if (s.monde) { var t = s.monde.trame; t.vuA = maintenant(); if (!T || s.monde.e !== T.e || t.n !== T.n || s.pause) T = t; else T.b = t.b; H.recevoir(t.e + t.n, t.te); H.figer(s.pause); } var q = [s.phase, s.phase === 'jeu' ? '' : s.cle, JSON.stringify([s.verres, s.classement]), s.phase === 'annonce' ? s.monde.berceau + s.joueurs.map(function (j) { return j.pret ? 1 : 0; }).join('') : ''].join('|'); if (q !== cle) { var meme = cle.split('|').slice(0, 2).join() === q.split('|').slice(0, 2).join(); cle = q; var c = tenir(coller(carte())); if (c && meme) c.classList.add('bm-meme'); remplir(voile, c); voile.style.display = c ? '' : 'none'; el.classList.toggle('bm-carte-la', !!c); } el.setAttribute('data-p', s.phase); void cleM; void live; } };
  }

  // ---------- salle d'attente et image d'entrée ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.bebe, vrais = s.joueurs.filter(function (j) { return !j.bot && j.connecte; }), j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, 'Un monstre dort dans un seul téléphone. Vous vous le passez toute la nuit, sans le réveiller. Vous gagnez ou vous perdez ensemble.'), j && j.gagnees ? h('p.note', {}, 'Tu as déjà tenu ' + pluriel(j.gagnees, 'nuit') + ' jusqu’au matin.') : null, h('p.note', {}, 'Les joueurs IA n’ont pas de mains : ils gardent la maison.'),
      hote ? [h('label', {}, 'Son sommeil'), rang(['lourd', 'normal', 'leger'].map(function (k) { return { v: k, t: G.SOMMEILS[k].nom }; }), r.sommeil, regler('sommeil')), h('small', {}, G.SOMMEILS[r.sommeil].texte), vrais.length > 1 ? [h('label', {}, 'Le téléphone qui sert de berceau'), rang(vrais.map(function (x) { return { v: x.id, t: x.nom }; }), r.berceau, regler('berceau')), h('small', {}, 'Il passera dans toutes les mains : choisissez le plus solide.')] : null, h('label', {}, 'Le bruit de la pièce'), rang([{ v: true, t: 'Le réveille' }, { v: false, t: 'Ne compte pas' }], r.oreille, regler('oreille'))] : h('p.note', {}, 'Le berceau : le téléphone ' + G.de(nomDe(s, r.berceau)) + '.'));
  }
  return { icone: '🍼', depart: 'Le coucher', duree: 'Longueur de la nuit', trinque: 'À chaque tiers de la nuit, qui a réveillé le bébé trinque. Une seule personne au plus, et personne si c’est la faute de tout le monde. Après une nuit gagnée, à trois et plus, la meilleure nounou offre une pénalité.', signature: function (s) { return [s.bebe, s.joueurs.map(function (j) { return j.gagnees; })]; }, etiquette: function (j, s) { return (j.bot ? 'garde la maison' : j.gagnees ? pluriel(j.gagnees, 'nuit') + ' jusqu’au matin' : 'première nuit') + (s.bebe && s.bebe.berceau === j.id ? ', berceau' : '') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
