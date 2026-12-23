// Spiritueux, côté écrans : le doigt (ou l'inclinaison) qui pousse le verre, l'accusation, et la télé qui montre la table.
var Modules = window.Modules || {};
Modules.spiritueux = (function () {
  var D = SpiritueuxDessin;
  function dans(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function points(n) { return n + ' point' + (n > 1 ? 's' : ''); }
  function sieges(s) { return (s.table || []).map(function (id) { var j = dans(s, id); return j ? { id: id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, absent: !j.connecte && !j.bot } : { id: id, nom: '?', emoji: '👤', couleur: '#8fa39b', absent: true }; }); }
  function seance(s) { return h('p.sp-seance', {}, h('span', {}, s.seance.icone), h('span', {}, h('b', {}, s.seance.nom), ' ', s.seance.texte)); }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = dans(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function lignes(s) { // ce que chacun a tenté, trié par points de la séance
    var B = s.bilan, par = {}; B.sieges.forEach(function (x) { par[x.id] = x; });
    return h('ul.sp-lignes', {}, B.sieges.slice().sort(function (a, b) { return B.lignes[b.id].pts - B.lignes[a.id].pts; }).map(function (x) {
      var l = B.lignes[x.id], p = par[l.proie], c = par[l.accuse];
      return h('li' + (l.pts ? '.gagne' : ''), {}, jetonJoueur(x), h('div', {}, h('b', {}, x.nom), h('small', {}, 'visait ' + (p ? p.nom : '?') + (l.demasque ? ' et s’est fait prendre' : l.voeu ? ', réussi !' : ''), h('br'), c ? 'accuse ' + c.nom + (l.trouve ? ' : juste !' : ' : raté') : 'n’accuse personne')), h('b.sp-pts', {}, l.pts ? '+' + l.pts : '0'));
    }));
  }
  function podium(s) {
    return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('b', {}, points(c.pos))); })),
      s.prix && s.prix.length ? h('ul.sp-prix', {}, s.prix.map(function (p) { var j = dans(s, p.id); return j ? h('li', {}, h('span', {}, p.icone), h('span', {}, h('b', {}, j.nom), ', ' + p.texte)) : null; })) : null);
  }
  function regles(s) { return h('ol.sp-regles', {}, h('li', {}, h('span', {}, '🫵'), h('span', {}, 'Un seul verre, et tout le monde le pousse. Personne ne voit qui pousse où.')), h('li', {}, h('span', {}, '🎯'), h('span', {}, 'Amène-le devant ta proie secrète : ', h('b', {}, points(s.prixVoeu)), '.')), h('li', {}, h('span', {}, '🕯️'), h('span', {}, 'Ta bougie baisse quand tu pousses, et tout le monde la voit. Quand une main est glacée ❄️, regarde ce que le verre fait sans elle.')), h('li', {}, h('span', {}, '🔎'), h('span', {}, 'Quelqu’un te vise. Trouve qui : ', h('b', {}, points(s.flair)), ', et son vœu ne compte plus. Il faut avoir poussé pour accuser.')), h('li', {}, h('span', {}, '🍸'), h('span', {}, 'La personne désignée paie. Si elle démasque son chasseur, c’est lui qui paie.'))); }

  // ---------- sons : le verre chante quand il glisse ----------
  var Chant = { o: null, suivre: function (v) {
    if (!Son.actif || !Son.ctx) return; if (!Chant.o) { var c = Son.ctx, o = c.createOscillator(), p = c.createOscillator(), a = c.createGain(), b = c.createGain(); o.type = 'sine'; p.type = 'sine'; b.gain.value = 0.35; a.gain.value = 0; o.connect(a); p.connect(b); b.connect(a); a.connect(Son.sortie); o.start(); p.start(); Chant.o = o; Chant.p = p; Chant.a = a; }
    var t = Son.ctx.currentTime, f = 420 + Math.min(1.2, v) * 460; Chant.o.frequency.setTargetAtTime(f, t, 0.12); Chant.p.frequency.setTargetAtTime(f * 2.01, t, 0.12); Chant.a.gain.setTargetAtTime(Math.min(0.1, v * 0.16), t, 0.1);
  }, taire: function () { if (Chant.o) { Chant.a.gain.setTargetAtTime(0, Son.ctx.currentTime, 0.08); var o = Chant.o, p = Chant.p; Chant.o = null; o.stop(Son.ctx.currentTime + 0.6); p.stop(Son.ctx.currentTime + 0.6); } } };
  // Le même son pour la télé et, sans télé, pour le téléphone de l'hôte.
  function Oreille() {
    var gel = '', cle = null, compte = 9; return { trame: function (m) { var k = m.gel.join(); if (k && k !== gel) Son.jouer([[2093, 0, 0.5], [2637, 0.07, 0.5], [3136, 0.14, 0.7]], 'sine'); gel = k; if (m.t < 0) { var n = Math.ceil(-m.t); if (n < compte && n <= 3) Son.jouer([[330, 0, 0.18]]); compte = n; } else if (compte < 9) { compte = 9; Son.jouer([[660, 0, 0.5]]); } }, phase: function (s) { if (s.cle === cle) return; cle = s.cle; if (s.phase !== 'seance') Chant.taire(); } };
  }
  function vibrer(v) { Effets.vibrer(v); }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, cle = null, im = null, plein = null, vues = {}, attendPlein = null, oreille = Oreille(), scene = D.Scene({}), film = null, phase = null, depuis = 0, gele = false, battement = 0;
    var u = [0, 0], doigt = null, mode = 'doigt', zero = null, envoi = { t: 0, vol: false, dernier: '' }, horloge = null, touches = {};
    var titre = h('b.sp-titre'), aide = h('p.sp-aide'), souffle = h('i'), cire = h('div.sp-cire', { 'aria-hidden': 'true' }, h('i')), temps = sablier(), voile = h('div.sp-voile'), lueur = h('div.sp-lueur');
    var gros = h('div.sp-compte');
    var pencher = h('button.secondaire', { type: 'button', onclick: basculer }), secouer = h('button.principal.sp-secouer', { type: 'button' }, '📳 Tapote ou secoue');
    var zone = h('div.sp-zone', {}, scene.el, Social.pave(moi, 'Glisse pour pousser le verre').el, lueur, gros), bas = h('div.sp-bas', {}, h('div.sp-souffle', { role: 'img', 'aria-label': 'Ton souffle' }, h('span', {}, 'Souffle'), h('div', {}, souffle)), aide, secouer, pencher);
    var el = h('main.sp-tel', {}, h('header.barre', {}, titre, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), temps, cire, zone, bas, voile);

    // Une poussée part au plus toutes les 80 ms, et la dernière part toujours : relâcher ne se perd jamais.
    function envoyer() {
      if (S.phase !== 'seance' || S.pause) return; var v = [Math.round(u[0] * 50) / 50, Math.round(u[1] * 50) / 50], k = v.join(), t = Date.now(); if (k === envoi.dernier || envoi.vol || t - envoi.t < 80) return;
      envoi.t = t; envoi.vol = true; envoi.dernier = k; api('/api/action', { type: 'jeu', v: { u: v } }).then(function () { envoi.vol = false; }, function () { envoi.vol = false; envoi.dernier = ''; });
    }
    function regler(x, y) { var d = Math.sqrt(x * x + y * y); if (d > 1) { x /= d; y /= d; } u = d < 0.1 ? [0, 0] : [x, y]; scene.tirer(u); }
    function battre() {
      if (S.phase === 'seance' && !S.pause) {
        if (mode === 'pencher' && Capteurs.incline && im && im.t > -0.4) { zero = zero || [Capteurs.gamma, Capteurs.beta]; regler((Capteurs.gamma - zero[0]) / 22, (Capteurs.beta - zero[1]) / 22); }
        else if (!doigt && mode === 'doigt') { var x = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), y = (touches.ArrowDown ? 1 : 0) - (touches.ArrowUp ? 1 : 0); regler(x * 0.8, y * 0.8); }
        envoyer(); var c = im && im.moi ? im.moi.c : 0, t = Date.now(); if (c > 0.35 && t - battement > 1100 - c * 850) { battement = t; vibrer(20 + c * 45); } if (S.hote === moi.id && !live.teles && im && im.t > 0) Chant.suivre(scene.vitesse());
      }
    }
    horloge = setInterval(battre, 50);
    function poser(e) { if (S.phase !== 'seance' || S.pause || mode !== 'doigt' || doigt) return; e.preventDefault(); doigt = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { zone.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } }
    function glisser(e) { if (!doigt || e.pointerId !== doigt.id) return; e.preventDefault(); regler((e.clientX - doigt.x) / 85, (e.clientY - doigt.y) / 85); }
    function lever(e) { if (doigt && e.pointerId === doigt.id) { doigt = null; regler(0, 0); } }
    zone.addEventListener('pointerdown', poser); zone.addEventListener('pointermove', glisser); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { zone.addEventListener(n, lever); });
    function touche(e) { if (/^Arrow/.test(e.key) && S.phase === 'seance') { touches[e.key] = e.type === 'keydown'; e.preventDefault(); } } window.addEventListener('keydown', touche); window.addEventListener('keyup', touche);
    function reprendreSouffle() { if (S.phase === 'seance' && S.seance.type === 'transe' && !S.pause && Date.now() - (reprendreSouffle.t || 0) > 110) { reprendreSouffle.t = Date.now(); api('/api/action', { type: 'jeu', v: { s: 1 } }).catch(function () { /* la suivante passera */ }); vibrer(15); } }
    secouer.addEventListener('pointerdown', function (e) { e.preventDefault(); reprendreSouffle(); }); secouer.addEventListener('click', function (e) { if (!e.detail) reprendreSouffle(); });
    function basculer() {
      if (mode === 'pencher') { mode = 'doigt'; regler(0, 0); return consignes(); } if (!Capteurs.possible()) return dire('L’inclinaison demande le mode sécurisé. Dans le hall : « Activer micro, caméra et mouvement ».', 5000);
      Capteurs.demander().then(function () { mode = 'pencher'; zero = null; doigt = null; regler(0, 0); consignes(); }).catch(function (e) { dire(e.message, 5000); });
    }
    function consignes() {
      pencher.textContent = mode === 'pencher' ? '👆 Pousser du doigt' : '📱 Pousser en inclinant'; pencher.style.display = Capteurs.possible() ? '' : 'none'; secouer.style.display = S.seance && S.seance.type === 'transe' ? '' : 'none';
      var p = S.moi && S.moi.proie && dans(S, S.moi.proie), g = im && im.gel.indexOf(moi.id) >= 0; if (!p) { remplir(aide, 'Tu entreras à la prochaine séance.'); return; }
      remplir(aide, g ? h('b.sp-froid', {}, '❄️ Ta main est glacée. Tout le monde regarde ce qui change.') : [h('b', {}, 'Ta proie : ' + p.emoji + ' ' + p.nom + '. '), im && im.moi && im.moi.s < 0.12 && S.seance.type !== 'dernier' ? h('b.sp-vide', {}, S.seance.type === 'transe' ? 'À bout de souffle : secoue !' : 'À bout de souffle : relâche un instant.') : im && im.moi && !im.moi.e ? 'Pousse encore pour avoir le droit d’accuser.' : S.seance.type === 'miroir' ? 'Tout est à l’envers.' : mode === 'pencher' ? 'Incline ton téléphone.' : 'Glisse ton doigt sur la table.']);
    }
    function pret(texte) { var d = dans(S, moi.id); return d && d.pret ? h('p.attente', {}, 'Prêt. On attend les autres.') : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (S.hote === moi.id && !live.teles && !Son.actif) Son.ouvrir(true); agir({ type: 'pret' }); } }, texte || 'Prêt'); }
    function rep(o) { return function (e) { var b = e.currentTarget.parentNode.querySelectorAll('button'); for (var i = 0; i < b.length; i++) b[i].disabled = true; agir({ type: 'reponse', rep: o }).then(function () { cle = null; }); }; }
    function avatar(j, plus) { return h('span.pion.grand' + (plus || ''), { style: '--c:' + j.couleur }, j.emoji); }
    function contenu() {
      var M = S.moi, B = S.bilan, moiJ = dans(S, moi.id);
      if (S.pause) return h('div.sp-carte', {}, h('h1', {}, 'Pause'));
      if (S.phase === 'annonce') return h('div.sp-carte', {}, h('h1', {}, 'Esprit, es-tu là ?'), regles(S), pret());
      if (S.phase === 'fin') return h('div.sp-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall'));
      if (S.phase === 'voeu') { var p = M.proie && dans(S, M.proie); return h('div.sp-carte', {}, S.fois > 1 ? h('p.sp-double', {}, 'Dernière séance : tout compte double') : null, h('p.sp-sur', {}, S.sujet.defi ? 'Défi pour la personne désignée' : 'On demande à l’esprit'), h('h1.sp-question', {}, S.sujet.texte), seance(S), p ? h('div.sp-proie', {}, h('small', {}, 'Ta proie. Cache ton écran.'), avatar(p), h('b', {}, p.nom)) : h('p.attente', {}, 'Tu entreras à la prochaine séance.'), p ? pret('Doigt sur le verre') : null); }
      if (S.phase === 'chute') { var d = dans(S, S.designe); return d ? h('div.sp-carte.sp-chute', {}, avatar(d), h('h1', {}, d.id === moi.id ? 'C’est toi.' : d.nom)) : null; }
      if (S.phase === 'accuse') {
        if (!M.assis) return h('div.sp-carte', {}, h('h1', {}, 'Ils cherchent qui les visait.')); if (M.accuse) { var a = dans(S, M.accuse); return h('div.sp-carte', {}, h('h1', {}, 'Tu accuses ' + (a ? a.nom : '?')), h('p.attente', {}, 'La vérité arrive.')); }
        if (!M.suspects) return h('div.sp-carte', {}, h('h1', {}, 'Tu n’as presque pas poussé.'), h('p', {}, 'L’esprit ne répond qu’à ceux qui participent : pas d’accusation cette fois.'));
        return h('div.sp-carte', {}, h('h1', {}, 'Qui te visait ?'), h('p', {}, S.designe === moi.id ? 'Trouve, et c’est lui qui paie à ta place.' : 'Trouver rapporte ' + points(S.flair * S.fois) + '.'), M.aide ? h('p.sp-aide-esprit', {}, 'Tu es dernier : l’esprit a écarté un innocent.') : null,
          h('div.sp-suspects', {}, M.suspects.map(function (id) { var j = dans(S, id); return j ? h('button', { type: 'button', style: '--c:' + j.couleur, onclick: rep({ accuse: id }) }, h('span.pion', { style: '--c:' + j.couleur }, j.emoji), h('span', {}, h('b', {}, j.nom), j.habitude ? h('small', {}, j.habitude) : null)) : null; })));
      }
      if (S.phase === 'resultat') {
        var l = B.lignes[moi.id], offre = S.offre && S.offre.id === moi.id && !S.offre.cible; film = film || D.Scene({ film: true }); film.el.className = 'sp-toile sp-film';
        return h('div.sp-carte', {}, h('h1', {}, S.parole), film.el, B.epreuve ? h('p.sp-double', {}, 'Défi pour ' + (dans(S, B.paie) || { nom: '?' }).nom + '. ' + S.sujet.texte) : null, l ? h('p.sp-mien', {}, l.pts ? '+' + points(l.pts) : 'Aucun point pour toi') : null,
          offre ? h('div.sp-suspects', {}, h('b', {}, 'Ni vu ni connu ! Offre une pénalité à…'), S.joueurs.filter(function (j) { return j.id !== moi.id; }).map(function (j) { return h('button', { type: 'button', style: '--c:' + j.couleur, onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, h('span.pion', { style: '--c:' + j.couleur }, j.emoji), h('b', {}, j.nom)); })) : null, verres(S), lignes(S), offre ? null : pret('Suite'));
      }
      if (S.phase === 'epreuve') { var e = S.epreuve, v = dans(S, e.id); if (e.id === moi.id) return h('div.sp-carte', {}, h('p.sp-sur', {}, 'L’esprit te demande'), h('h1.sp-question', {}, S.sujet.texte), h('p', {}, 'La table juge. Réussi : ' + points(S.defi1) + '. Sinon, pénalité.'), h('button.secondaire', { type: 'button', onclick: rep({ refuse: true }) }, 'Je refuse, je paie'));
        return h('div.sp-carte', {}, h('p.sp-sur', {}, 'L’esprit ordonne à ' + (v ? v.nom : '?')), h('h1.sp-question', {}, S.sujet.texte), M.voix === undefined ? h('div.sp-juge', {}, h('button.principal', { type: 'button', onclick: rep({ bravo: true }) }, '👏 Convaincu'), h('button.secondaire', { type: 'button', onclick: rep({ bravo: false }) }, '👎 Pas vraiment')) : h('p.attente', {}, 'C’est noté.')); }
      if (S.phase === 'verdict') return h('div.sp-carte', {}, h('h1', {}, S.parole), S.epreuve.ok ? h('p.sp-mien', {}, '+' + points(S.defi1)) : verres(S), pret('Suite')); return null;
    }
    function menu() {
      var hote = S.hote === moi.id;
      outils.feuille('La partie', h('div', {}, h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); if (Son.actif) { Son.couper(true); Chant.taire(); dire('Son coupé sur ce téléphone.'); } else { Son.couper(false); Son.ouvrir(); } } }, Son.actif ? '🔇 Couper le son ici' : '🔊 Mettre le son sur ce téléphone'), h('b', {}, 'Les règles'), regles(S), hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran, après le film pour ne pas gâcher la révélation. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } clearTimeout(attendPlein); if (!v) return;
      var reste = S.phase === 'resultat' ? 7000 - (Date.now() - depuis) : 0; if (reste > 0) { attendPlein = setTimeout(trinquer, reste); return; } function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1) + (v.serie > 1 ? ' (×' + v.serie + ')' : '')), v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); vibrer([200, 80, 200]);
    }
    function recevoir(m) {
      im = m; scene.image(m); lueur.style.opacity = m.moi && m.t > 0 ? Math.max(0, m.moi.c - 0.15) : 0; cire.firstChild.style.transform = 'scaleX(' + Math.max(0, Math.min(1, 1 - m.t / S.duree)) + ')'; if (m.moi) { souffle.style.transform = 'scaleX(' + m.moi.s + ')'; souffle.parentNode.classList.toggle('vide', m.moi.s < 0.25); }
      var g = m.gel.indexOf(moi.id) >= 0; if (g && !gele) vibrer([40, 40, 40, 40, 120]); gele = g; el.classList.toggle('sp-gele', g); if (S.phase === 'seance') { consignes(); gros.textContent = m.t < 0 ? Math.min(3, Math.ceil(-m.t)) : ''; titre.textContent = S.sujet.defi ? 'Qui fera le défi ?' : S.sujet.texte; }
    }
    return { el: el, trame: function (m) { if (m.m !== S.cle || S.phase !== 'seance') return; if (S.hote === moi.id && !live.teles) oreille.trame(m); recevoir(m); },
      fin: function () { clearInterval(horloge); scene.fin(); if (film) film.fin(); outils.fermer(); if (plein) plein.remove(); clearTimeout(attendPlein); Chant.taire(); Capteurs.secousse = null; window.removeEventListener('keydown', touche); window.removeEventListener('keyup', touche); },
      maj: function (s, l) {
        S = s; if (l) live = l; if (phase !== s.cle) { phase = s.cle; depuis = Date.now(); if (s.phase === 'voeu') { scene.raz(); im = null; } if (s.phase === 'seance') { envoi.dernier = ''; doigt = null; zero = null; u = [0, 0]; scene.tirer(u); } Capteurs.secousse = s.phase === 'seance' && s.seance.type === 'transe' ? reprendreSouffle : null; }
        if (s.hote === moi.id && !live.teles) oreille.phase(s); scene.asseoir(sieges(s)); scene.viser(s.phase === 'seance' && s.moi ? s.moi.proie : null); scene.geler(s.pause); scene.designer(s.phase === 'chute' ? s.designe : null); if (s.pause) Chant.taire(); if (s.trame && (s.phase !== 'seance' || !im || s.pause)) recevoir(s.trame);
        temps.style.display = s.reste === null ? 'none' : ''; cire.style.display = s.phase === 'seance' ? '' : 'none'; bas.style.visibility = s.phase === 'seance' ? '' : 'hidden'; if (s.phase !== 'seance') gros.textContent = '';
        if (s.phase !== 'seance') titre.textContent = s.phase === 'annonce' || s.phase === 'fin' ? 'Spiritueux' : 'Séance ' + s.manche + ' sur ' + s.total; else if (!im || s.pause) consignes();
        var d = dans(s, moi.id), k = JSON.stringify([s.cle, s.pause, s.moi, d && d.pret, s.verres, s.offre, s.classement, s.epreuve]); if (k !== cle) { var neuf = !cle || JSON.parse(cle)[0] !== s.cle, haut = voile.scrollTop; cle = k; var c = contenu(); voile.style.display = c ? '' : 'none'; voile.className = 'sp-voile' + (s.phase === 'chute' && !s.pause ? ' sp-leger' : ''); remplir(voile, c); voile.scrollTop = neuf ? 0 : haut; if (neuf && s.phase === 'resultat' && !s.pause && film) film.rejouer(s.bilan); }
        trinquer();
      } };
  }

  // ---------- télé ----------
  function tele(s0, live) {
    var S = s0, scene = D.Scene({ tele: true }), oreille = Oreille(), cote = h('div.sp-cote'), plein = h('div.zone'), temps = sablier(), cire = h('div.sp-cire', {}, h('i')), titre = h('b'), cle = null, phase = null, gros = h('div.sp-compte'), dit = h('p.sp-froid-tv'), gel = null;
    var el = h('main.sp-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), titre, h('div', {}, temps, cire)), h('div.sp-table', {}, scene.el, gros), cote, dit, plein), horloge = setInterval(function () { if (S.phase === 'seance' && !S.pause) Chant.suivre(scene.vitesse()); }, 60);
    function scores() { return h('ul.sp-scores', {}, S.joueurs.slice().sort(function (a, b) { return b.pts - a.pts; }).map(function (j) { return h('li' + (j.connecte || j.bot ? '' : '.absent'), {}, jetonJoueur(j), h('b', {}, j.nom), j.repondu || (S.phase === 'voeu' && j.pret) ? h('span', {}, '✓') : null, j.fois > 1 ? h('small', {}, '×' + j.fois) : null, h('b.sp-pts', {}, j.pts)); })); }
    function question() { return [S.fois > 1 ? h('p.sp-double', {}, 'Dernière séance : tout compte double') : null, h('p.sp-sur', {}, S.sujet.defi ? 'Défi pour la personne désignée' : 'On demande à l’esprit'), h('h1.sp-question', {}, S.sujet.texte)]; }
    function lateral() {
      if (S.phase === 'voeu') return [question(), seance(S), h('p.sp-sur', {}, 'Découvrez votre proie sur votre téléphone. Cachez votre écran.'), scores()]; if (S.phase === 'seance') return [question(), seance(S), scores()];
      if (S.phase === 'chute') return [h('h1.sp-geant', {}, (dans(S, S.designe) || { nom: '?' }).nom), question()]; if (S.phase === 'accuse') return [h('h1', {}, 'Quelqu’un vous visait. Qui ?'), h('p', {}, 'Souvenez-vous : quelle bougie baissait quand le verre venait vers vous ?'), scores()];
      if (S.phase === 'resultat') return [h('h1', {}, S.parole), S.bilan.epreuve ? h('p.sp-double', {}, 'Défi pour ' + (dans(S, S.bilan.paie) || { nom: '?' }).nom + '. ' + S.sujet.texte) : null, verres(S), lignes(S)]; return null;
    }
    function pleine() {
      if (S.phase === 'annonce') return h('div.sp-carte', {}, h('h1', {}, 'Esprit, es-tu là ?'), regles(S), h('p.centre', {}, S.joueurs.filter(function (j) { return !j.bot; }).map(function (j) { return h('span.sp-pret' + (j.pret ? '.oui' : ''), {}, jetonJoueur(j)); })));
      if (S.phase === 'epreuve') { var j = dans(S, S.epreuve.id); return h('div.sp-carte', {}, j ? h('span.pion.grand', { style: '--c:' + j.couleur }, j.emoji) : null, h('h1', {}, (j ? j.nom : '?') + ', l’esprit t’ordonne'), h('p.sp-ordre', {}, S.sujet.texte), h('p', {}, 'La table juge sur son téléphone.')); }
      if (S.phase === 'verdict') return h('div.sp-carte', {}, h('h1', {}, S.parole), S.epreuve.ok ? h('p.sp-ordre', {}, '+' + points(S.defi1)) : verres(S)); if (S.phase === 'fin') return h('div.sp-carte', {}, podium(S)); return null;
    }
    function recevoir(m) {
      scene.image(m); cire.firstChild.style.transform = 'scaleX(' + Math.max(0, Math.min(1, 1 - m.t / S.duree)) + ')'; gros.textContent = m.t < 0 && S.phase === 'seance' ? Math.min(3, Math.ceil(-m.t)) : '';
      var k = m.gel.join(); if (k !== gel) { gel = k; dit.textContent = m.gel.length ? '❄️ Main glacée : ' + m.gel.map(function (id) { return (dans(S, id) || { nom: '?' }).nom; }).join(' et ') + '. Regardez le verre.' : ''; }
    }
    return { el: el, trame: function (m) { if (m.m !== S.cle || S.phase !== 'seance') return; oreille.trame(m); recevoir(m); }, fin: function () { clearInterval(horloge); scene.fin(); Chant.taire(); },
      maj: function (s, l) {
        S = s; if (l) live = l; oreille.phase(s); var neuf = phase !== s.cle; phase = s.cle; if (neuf && s.phase === 'voeu') scene.raz(); if (s.bilan === null || s.phase !== 'resultat') scene.asseoir(sieges(s)); scene.geler(s.pause); if (s.pause) Chant.taire();
        if (s.phase !== 'seance') { gros.textContent = ''; dit.textContent = ''; gel = null; } if (s.trame && (neuf || s.pause)) recevoir(s.trame); if (['chute', 'accuse'].indexOf(s.phase) >= 0) scene.designer(s.designe); if (neuf && s.phase === 'resultat') scene.rejouer(s.bilan);
        titre.textContent = s.pause ? 'Pause' : s.phase === 'fin' || s.phase === 'annonce' ? 'Spiritueux' : 'Séance ' + s.manche + ' sur ' + s.total; temps.style.display = s.reste === null ? 'none' : ''; cire.style.display = s.phase === 'seance' ? '' : 'none';
        var k = JSON.stringify([s.cle, s.joueurs.map(function (j) { return [j.id, j.pts, j.repondu, j.pret, j.connecte]; }), s.verres, s.pause]); if (k !== cle) { cle = k; var p = pleine(); el.classList.toggle('sp-plein', !!p); remplir(plein, p); remplir(cote, p ? null : lateral()); }
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var o = s.spiritueux, t = { questions: 'L’esprit répond à des questions indiscrètes. La personne désignée prend une pénalité.', defis: 'Chaque séance a un défi, annoncé avant. La personne désignée le fait devant tout le monde, ou prend une pénalité.', mixte: 'Une question, puis un défi, et ainsi de suite.' }[o.esprit];
    return h('div', {}, h('p', {}, points(s.prixVoeu) + ' si le verre s’arrête devant ta proie, ' + points(s.flair) + ' si tu trouves qui te visait. ' + s.total + ' séances, la dernière compte double.'), h('label', {}, 'L’esprit veut'), s.hote === moi.id ? rang([{ v: 'questions', t: '🔮 Des réponses' }, { v: 'defis', t: '🎪 Des défis' }, { v: 'mixte', t: 'Les deux' }], o.esprit, regler('esprit')) : null, h('p.note', {}, t));
  }
  return { icone: '🔮', affiche: D.affiche, depart: 'Poser le doigt sur le verre', duree: 'Nombre de séances', trinque: 'À chaque séance, la personne désignée trinque, ou son chasseur si elle le démasque.', signature: function (s) { return [s.spiritueux, s.total, s.prixVoeu]; }, etiquette: function (j, s) { return j.bot ? 'joueur IA' : j.id === s.hote ? 'hôte' : j.habitude || j.portrait; }, attente: attente, telephone: telephone, tele: tele };
})();
