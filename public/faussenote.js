// Fausse Note, côté écrans. Le téléphone joue sa partie et montre les portraits des autres ; la télé montre la scène et ne dit jamais qui sonne faux.
// Tous les téléphones affichent exactement la même chose, quel que soit le rôle. Le rôle ne s'affiche que tant que le doigt reste posé sur la carte, toujours sur le même papier.
var Modules = window.Modules || {};
Modules.faussenote = (function () {
  var F = FausseNote, D = SceneFN;
  function trouver(s, id) { return s.joueurs.filter(function (j) { return String(j.id) === String(id); })[0]; }
  function nom(s, id) { var j = trouver(s, id); return j ? j.nom : '?'; }
  function points(n) { return n + ' point' + (n > 1 ? 's' : ''); }
  function enSemble(l) { return l.join(', ').replace(/, ([^,]*)$/, ' et $1'); }
  function instrument(j) { return j && F.INSTRUMENTS[j.inst] ? F.INSTRUMENTS[j.inst].nom : ''; }
  function image(j) { return h('span.fn-inst', { svg: D.dessin(j.inst) }); }
  function moment(s) { // où en est le bal, pour cet écran
    var o = Moment.o; if (!s.morceau || !o) return null; var p = o.programme(), t = o.temps(); if (!p) return null; var T = p.t, i, k = -1; for (i = 0; i < T.solos.length; i++) if (t >= T.solos[i][0] && t < T.solos[i][1]) k = i;
    return { t: t, p: p, quoi: t < T.debut ? 'compte' : k >= 0 ? 'solo' : t < T.ref ? 'ref' : t < T.tour ? 'un' : t < T.fin ? 'deux' : 'fin', solo: k >= 0 ? s.morceau.ordre[k] : null, rang: k };
  }
  var Moment = { o: null };
  var REGLES = [['juste', 'Tous les téléphones jouent le même air. Un seul joue faux, et son joueur le sait.'], ['👂', 'Levez-vous. Approche ton oreille des autres téléphones, un par un.'], ['👆', 'Un doute ? Touche son portrait. Plus tu vises juste longtemps, plus tu gagnes.'], ['faux', 'Tu as la fausse note ? Touche quelqu’un : c’est lui qui jouera faux, quelques secondes. Puis elle te revient.']];
  function regles() { return h('ul.fn-regles', {}, REGLES.map(function (x) { return h('li', {}, x[0] === 'juste' || x[0] === 'faux' ? h('span.fn-note', { svg: D.note(x[0] === 'faux') }) : h('span', {}, x[0]), h('span', {}, x[1])); })); }
  function speciale(s) { return s.sp ? h('div.fn-speciale', {}, h('span', {}, s.sp.icone), h('div', {}, h('b', {}, s.sp.nom), h('p', {}, s.sp.texte))) : null; }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = trouver(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit' : j.nom), h('span', {}, v.texte))) : null; })) : null; }
  function bilan(s) {
    var L = s.resultat.lignes; return h('ul.resultats.fn-bilan', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[b.id].points - L[a.id].points; }).map(function (j) { var l = L[j.id]; return h('li' + (l.role === 'faux' ? '.traitre' : '') + (l.ok ? '.gagne' : '.perd') + (s.moi && j.id === s.moi.id ? '.toi' : ''), {}, h('span.badge', {}, l.role === 'juste' ? l.ok ? '✓' : '✗' : '♭'), jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.gain' + (l.points ? '.plus' : ''), {}, '+' + l.points)); }));
  }
  function podium(s) {
    return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('b', {}, points(c.pos))); })),
      s.prix && s.prix.length ? h('ul.fn-prix', {}, s.prix.map(function (p) { var j = trouver(s, p.id); return j ? h('li', {}, h('span', {}, p.icone), h('span', {}, h('b', {}, j.nom), ', ' + p.texte)) : null; })) : null);
  }
  function plaidoyer(s, places) { // les accusations : qui montre qui du doigt, les accusés d'abord
    var l = {}; s.joueurs.forEach(function (j) { var v = s.votes && s.votes[j.id]; if (v) (l[v] = l[v] || []).push(j); });
    function accuse(id) { return s.accuses.map(String).indexOf(id) >= 0; }
    var c = Object.keys(l).sort(function (a, b) { return accuse(b) - accuse(a) || l[b].length - l[a].length; }); return c.length ? h('ul.fn-votes' + (places === 3 && c.length > 2 ? '.fn-trio' : ''), {}, c.slice(0, places).map(function (id) { var j = trouver(s, id); return j ? h('li' + (accuse(id) ? '.accuse' : ''), {}, jetonJoueur(j), h('b', {}, j.nom), h('span', {}, l[id].map(function (v) { return jetonJoueur(v, '.fn-petit'); }))) : null; })) : h('p.attente', {}, 'Personne n’a accusé personne.');
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var S = s0, moi = outils.moi, orch = Orchestre.creer(), cle = null, signe = null, plein = null, vues = {}, cartes = {}, muetA = 0, verrou = 0; Moment.o = orch;
    var titre = h('div.fn-titre'), corps = h('div.corps'), etat = h('p.etat-jeu'), bouche = h('button.fn-bouche', { type: 'button', onclick: rouvrir }), ressort = h('i'), dit = h('b'), jauge = h('div.fn-ressort', {}, h('span', {}, ressort), dit);
    var el = h('main.jeu-tel.fn-tel', {}, h('header.barre', {}, titre, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), etat, corps, bouche);
    function envoyer(v) { return agir({ type: 'jeu', v: v }); }
    function rouvrir() { if (Son.coupe) Son.couper(false); Son.debloquer(); Son.reveiller(); muetA = 0; bouche.classList.remove('ouvert'); }

    // Ce que ce téléphone joue : sa partie, ou celle du joueur IA vers lequel il tend l'oreille. Sans télé, celui de l'hôte prête aussi sa voix aux solos des joueurs IA.
    function voix() {
      var m = S.morceau, moi_ = S.moi, l = []; if (!m || !moi_) return l; var k = m.ordre.indexOf(moi.id), fort = m.sp === 'pianissimo' ? 0.2 : 0.8, ec = moi_.ecoute, J = trouver(S, moi.id);
      if (moi_.joue && J && J.inst !== null) l.push({ inst: J.inst, canon: m.canon[moi.id], faux: moi_.faux, joue: function (n, t) { if (n.q === k && k >= 0) return m.genre === 'bal' && m.sp === 'pianissimo' ? 0.35 : 1; if (n.q !== 'tous') return 0; if (ec && t >= ec.de && t < ec.a) return 0; return t < moi_.fin ? fort : 0; } });
      if (ec) l.push({ inst: ec.inst, canon: m.canon[ec.id], faux: ec.faux, joue: function (n, t) { var p = trouver(S, ec.id); return n.q === 'tous' && t >= ec.de && t < ec.a && p && !p.arrete ? fort : 0; } });
      if (Son.actif) S.muets.forEach(function (x) { var i = m.ordre.indexOf(x.id); if (i >= 0) l.push({ inst: x.inst, canon: 0, faux: x.faux, joue: function (n) { return n.q === i ? 0.9 : 0; } }); }); return l;
    }

    // ---------- la carte secrète ----------
    var TEXTES = { juste: ['Tu joues juste', 'Trouve celui qui joue faux, et touche son portrait.'], inconnu: ['Personne ne sait', 'C’est peut-être ton téléphone. Écoute-le aussi.'] };
    function secret(s) { return s.moi.role === 'faux' ? ['Tu as la fausse note', 'Touche quelqu’un : il jouera faux ' + Math.round(s.delais.saut) + ' secondes à ta place. Puis elle te revient.'] : TEXTES[s.moi.role] || ['Tu regardes', 'Tu joues à la prochaine manche.']; }
    function tenir(b, montrer, cacher) {
      function voir(e) { if (e && e.preventDefault) e.preventDefault(); montrer(); } b.addEventListener('contextmenu', function (e) { e.preventDefault(); }); ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'touchend', 'keyup'].forEach(function (x) { b.addEventListener(x, cacher); });
      b.addEventListener(window.PointerEvent ? 'pointerdown' : 'touchstart', voir); b.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') voir(e); });
    }
    function carte(s) {
      var dos = [h('span.fn-note', { svg: D.note(false) }), h('b', {}, 'Maintiens pour voir ta carte'), h('small', {}, 'Cache l’écran avec ta main')], b = h('button.fn-carte', { type: 'button', 'aria-label': 'Maintenir pour voir ta carte' }, dos);
      tenir(b, function () { var x = secret(S); b.classList.add('ouverte'); remplir(b, h('b', {}, x[0]), h('small', {}, x[1])); }, function () { if (b.classList.contains('ouverte')) { b.classList.remove('ouverte'); remplir(b, dos); vues.carte = s.cle; } }); return b;
    }
    // Pendant le bal, la même carte se rouvre d'un doigt, sur tous les téléphones.
    function rappel() { var b = h('button.fn-rappel', { type: 'button', 'aria-label': 'Maintenir pour revoir ta carte' }, h('span', {}, '🎴'), h('small', {}, 'Ta carte')), v = null; tenir(b, function () { var x = secret(S); if (!v) el.appendChild(v = h('div.fn-revue', {}, h('b', {}, x[0]), h('p', {}, x[1]))); }, function () { if (v) v.remove(); v = null; }); return b; }

    // ---------- les portraits ----------
    function portraits(s, choisir, avecMoi) {
      cartes = {}; var l = s.joueurs.filter(function (j) { return j.joue && (avecMoi || j.id !== moi.id); });
      var parRang = l.length > 6 ? 3 : l.length > 3 ? 2 : 1; return h('div.fn-portraits', { 'data-n': ['un', 'deux', 'trois'][parRang - 1], style: '--rangs:' + Math.ceil(l.length / parRang) }, l.map(function (j) {
        var b = h('button.fn-portrait', { type: 'button', onclick: function () { choisir(j); } }, h('span.fn-tete', {}, jetonJoueur(j), image(j)), h('b', {}, j.id === moi.id ? 'Moi' : j.nom)), c = h('div.fn-case', {}, b, j.bot && s.phase === 'bal' ? h('button.fn-oreille', { type: 'button', 'aria-label': 'Écouter ' + j.nom, onclick: function () { envoyer({ ecoute: j.id }); } }, '👂') : null);
        cartes[j.id] = { el: c, b: b }; return c;
      }));
    }
    function marquer(id, ferme) { for (var k in cartes) { var j = trouver(S, k), c = cartes[k]; c.el.classList.toggle('vise', String(id) === k); c.el.classList.toggle('dort', !!(j && j.arrete)); c.el.classList.toggle('ecoute', !!(S.moi && S.moi.ecoute && String(S.moi.ecoute.id) === k)); c.b.setAttribute('aria-pressed', String(String(id) === k)); } corps.classList.toggle('ferme', !!ferme); }
    function viser(j) { var m = moment(S); if (!m || !S.moi.joue || m.t < Math.max(S.moi.libre, verrou) || m.t < m.p.t.ref || m.t >= m.p.t.fin) return; verrou = m.t + 1.5; S.moi.cible = j.id; marquer(j.id, true); Son.debloquer(); envoyer({ vise: j.id }); }

    function pret(texte, attente) { var j = trouver(S, moi.id); return j && j.pret ? h('p.attente.colle.fn-attend', {}, attente || 'On attend les autres.') : h('button.principal.colle', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; Orchestre.taireEssai(); Son.debloquer(); Orchestre.accorderHeure(); agir({ type: 'pret' }); } }, texte); }
    function aide() { outils.feuille('On ne t’entend pas ?', h('ul.fn-aide', {}, [['🔊', 'Monte le volume à fond, avec les boutons du côté.'], ['🔕', 'Sur iPhone, enlève le mode silencieux : le petit bouton au-dessus du volume, ou le centre de contrôle.'], ['🎧', 'Déconnecte tes écouteurs ou ton enceinte Bluetooth, sinon le son part là-bas.'], ['✋', 'Ne bouche pas le haut-parleur : il est en bas du téléphone.']].map(function (x) { return h('li', {}, h('span', {}, x[0]), h('span', {}, x[1])); }))); }
    function essayer(faux) { var j = trouver(S, moi.id); if (Orchestre.essai(j && j.inst !== null ? j.inst : 0, faux)) Orchestre.accorderHeure(); }

    function contenu(s) {
      var m = s.moi || {};
      if (s.phase === 'fin') return [podium(s), s.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')];
      if (!m.joue && s.phase !== 'bilan') return [h('h2.question', {}, 'Tu entres à la prochaine manche'), h('p.centre', {}, 'En attendant, tends l’oreille.')];
      switch (s.phase) {
        case 'regles': return [regles(), h('div.fn-essais', {}, h('p', {}, h('b', {}, 'Volume à fond'), ', et compare :'), h('button', { type: 'button', onclick: function () { essayer(false); } }, h('span.fn-note', { svg: D.note(false) }), h('b', {}, 'Juste')), h('button', { type: 'button', onclick: function () { essayer(true); } }, h('span.fn-note', { svg: D.note(true) }), h('b', {}, 'Faux'))), h('button.lien.fn-rien', { type: 'button', onclick: aide }, 'Je n’entends rien'), pret('J’ai compris')];
        case 'accord': return [h('div.fn-soliste')];
        case 'role': return [h('h1.centre', {}, s.air), speciale(s), carte(s), pret('C’est vu')];
        case 'bal': return [h('div.fn-barre', {}, rappel(), jauge), portraits(s, viser, s.sp && s.sp.id === 'somnambule'), h('p.fn-geste', {}, s.sp && s.sp.id === 'somnambule' ? 'Touche ton suspect, même si c’est toi.' : 'Juste ? Touche ton suspect. Fausse note ? Touche ta victime.')];
        case 'mot': return [h('h1.centre', {}, 'Qui jouait faux ?'), portraits(s, function (j) { S.moi.accuse = j.id; S.moi.sur = false; marquer(j.id); envoyer({ accuse: j.id }); valider(S); }, s.sp && s.sp.id === 'somnambule'), h('div.fn-valider.colle')];
        case 'proces': return [h('h1.centre', {}, s.parole), plaidoyer(s, 5), h('p.fn-tends')];
        case 'verite': return [h('div.fn-verite', {}, s.coupables.map(function (id) { var j = trouver(s, id); return j ? h('span.pion.grand', { style: '--c:' + j.couleur }, j.emoji) : null; }), h('span.fn-note', { svg: D.note(true) })), h('h1.centre', {}, s.coupables.indexOf(moi.id) >= 0 && !(s.sp && s.sp.id === 'somnambule') ? 'Tout le monde sait, maintenant' : s.parole), h('p.centre', {}, s.resultat.sousTitre)];
        case 'bilan': var r = s.resultat; return [h('h1.centre', {}, r.titre), h('p.centre', {}, s.parole === r.titre ? r.sousTitre : s.parole), r.remarque ? h('p.fn-remarque', {}, r.remarque) : null, bilan(s), D.trajet(s, r), pret(s.manche >= s.total ? 'Voir le classement' : 'Manche suivante')];
      } return null;
    }
    function valider(s) { var z = corps.querySelector('.fn-valider'); if (!z) return; var m = s.moi; remplir(z, m.sur ? h('p.attente.fn-attend', {}, 'Tu accuses ' + (m.accuse === moi.id ? 'ton propre téléphone' : nom(s, m.accuse)) + '.') : h('button.principal', { type: 'button', disabled: !m.accuse, onclick: function (e) { e.currentTarget.disabled = true; envoyer({ sur: true }); } }, m.accuse ? 'Accuser ' + (m.accuse === moi.id ? 'mon téléphone' : nom(s, m.accuse)) : 'Touche un portrait')); }
    function trinquer(s) {
      var v = s.phase === 'bilan' && s.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return;
      function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1) + (v.serie > 1 ? '. Pénalité ×' + v.serie : '')), v.boit ? h('p', {}, v.compte + ' sur ' + s.plafond + ' au plus par partie') : null,
        h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function menu() {
      var hote = S.hote === moi.id, G = S.gains, valeur = h('b', {}, dire_(Orchestre.etat().cale)); function dire_(c) { return c ? (c > 0 ? '+' : '−') + Math.abs(c) + ' ms' : 'au milieu'; }
      function bouger(d) { return function () { valeur.textContent = dire_(Orchestre.caler(d)); }; }
      outils.feuille('La partie', h('div', {}, regles(), h('p.note', {}, 'Points : ' + G.juste + ' pour une accusation juste, et jusqu’à 2 de flair selon le temps passé à viser juste. La fausse note marque jusqu’à ' + G.trompe + ', selon la part de la table qu’elle a trompée.'),
        h('p.note', {}, '📵 On approche l’oreille, jamais le téléphone. Deux iPhone dont les hauts se touchent proposent un partage AirDrop : rien ne part tant que personne ne touche « Partager ». Pour ne plus le voir : Réglages, Général, AirDrop, « Rapprocher les appareils ».'),
        h('label', {}, 'Mon téléphone est décalé des autres'), h('div.rang.fn-cale', {}, h('button.secondaire', { type: 'button', onclick: bouger(20) }, 'Il traîne'), valeur, h('button.secondaire', { type: 'button', onclick: bouger(-20) }, 'Il devance')), h('button.lien', { type: 'button', onclick: aide }, 'On ne m’entend pas'),
        hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }

    // ---------- dix fois par seconde ----------
    function situer(e, t) { if (etat.textContent !== t) etat.textContent = t; if (document.body.getAttribute('data-etat') !== e) document.body.setAttribute('data-etat', e); etat.style.display = S.phase === 'fin' ? 'none' : ''; }
    function battre() {
      var s = S, m = s.moi || {}, p = s.phase, M = moment(s), J = trouver(s, moi.id);
      // Le son peut manquer après un appel ou une page rechargée : il faut un doigt pour le rendre. On le demande en grand.
      var manque = !!s.morceau && s.morceau.ordre.indexOf(moi.id) >= 0 && !s.pause && m.joue && !orch.pret(); muetA = manque ? muetA || performance.now() : 0; var ouvert = manque && performance.now() - muetA > 700; if (ouvert !== bouche.classList.contains('ouvert')) { bouche.classList.toggle('ouvert', ouvert); if (ouvert) remplir(bouche, h('span', {}, '🔇'), h('b', {}, Son.coupe ? 'Le son de ce téléphone est coupé' : 'Touche pour jouer'), h('small', {}, 'Sans son, on ne peut pas t’écouter.')); }
      if (s.pause) return situer('attend', 'Pause');
      if (!m.joue && p !== 'bilan' && p !== 'fin') return situer('regarde', 'Écoute');
      if (p === 'regles') return situer(J && J.pret ? 'attend' : 'joue', J && J.pret ? 'Prêt' : 'Règle ton volume');
      if (p === 'accord' && M) {
        var z = corps.querySelector('.fn-soliste'), c = M.solo === null ? 'rien' : M.solo; if (z && z.c !== c) { z.c = c; var j = M.solo !== null && trouver(s, M.solo); remplir(z, j ? [h('span.pion.grand', { style: '--c:' + j.couleur }, j.emoji), image(j), h('h1', {}, j.id === moi.id ? 'À toi !' : j.nom), h('p', {}, j.id === moi.id ? 'Tu es ' + instrument(j) + '. Tends ton téléphone vers les autres.' : instrument(j))] : [h('h1', {}, 'L’orchestre se présente'), h('p', {}, 'Retiens l’instrument de chacun.')], h('button.lien', { type: 'button', onclick: aide }, 'On ne m’entend pas')); }
        return situer(M.solo === moi.id ? 'joue' : 'regarde', M.solo === moi.id ? 'Tu joues' : 'Écoute');
      }
      if (p === 'role') return situer('joue', 'Regarde ta carte');
      if (p === 'bal' && M) {
        var t = M.t, T = M.p.t, libre = Math.max(m.libre, verrou > t ? verrou : 0), solo = M.quoi === 'solo' ? trouver(s, M.solo) : null;
        if (t < T.ref) { dit.textContent = t < T.debut ? 'Le chef compte…' : 'Pour l’instant, tout est juste.'; ressort.style.transform = 'scaleX(1)'; jauge.className = 'fn-ressort'; marquer(null, true); }
        else {
          var ferme = t < libre, reste = m.fin - t; jauge.className = 'fn-ressort' + (reste <= 0 ? ' plat' : ferme ? ' ferme' : ' ouvert'); ressort.style.transform = 'scaleX(' + Math.max(0, Math.min(1, reste / s.delais.ressort)).toFixed(3) + ')';
          var phrase = t >= T.fin ? 'Terminé !' : reste <= 0 ? 'Ta musique s’est arrêtée. Touche un portrait !' : ferme ? 'Ton téléphone se remonte… ' + Math.ceil(libre - t) : 'Touche un portrait ! ' + Math.ceil(reste); if (dit.textContent !== phrase) dit.textContent = phrase; marquer(m.cible, ferme);
        }
        var ec = m.ecoute && t < m.ecoute.a ? m.ecoute : null; if (ec) return situer('regarde', 'Tu écoutes ' + nom(s, ec.id));
        return t < T.ref ? situer('attend', t < T.debut ? 'Prêt ?' : 'Retiens cet air') : solo ? situer(solo.id === moi.id ? 'gagne' : 'regarde', solo.id === moi.id ? 'À toi, en solo !' : 'Chut… Solo de ' + solo.nom) : situer('joue', M.quoi === 'deux' ? 'Dernière chance d’écouter' : 'Debout ! Tends l’oreille');
      }
      if (p === 'mot') return situer(m.sur ? 'attend' : 'joue', m.sur ? 'Accusé' : 'Accuse');
      if (p === 'proces') { var q = corps.querySelector('.fn-tends'), txt = s.accuses.indexOf(moi.id) >= 0 ? M && M.solo === moi.id ? 'Écoutez-le bien…' : 'Tends ton téléphone. Il va rejouer, seul.' : 'Écoutez bien.'; if (q && q.textContent !== txt) q.textContent = txt; return situer(s.accuses.indexOf(moi.id) >= 0 ? 'perd' : 'regarde', s.accuses.indexOf(moi.id) >= 0 ? 'C’est toi qu’on écoute' : 'Écoute'); }
      if (p === 'verite' || p === 'bilan') { var l = s.resultat && s.resultat.lignes[moi.id]; return l ? situer(l.ok ? 'gagne' : 'perd', (l.ok ? 'Bien joué' : l.role === 'faux' ? 'Démasqué' : 'Raté') + ', +' + points(l.points)) : situer('regarde', 'Regarde'); }
    }
    orch.demarrer(); var tic = setInterval(battre, 100);
    return { el: el, fin: function () { clearInterval(tic); orch.fin(); Orchestre.taireEssai(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); if (Moment.o === orch) Moment.o = null; },
      maj: function (s) {
        S = s; var j = trouver(s, moi.id), libre = s.moi ? s.moi.libre : 0; if (libre > verrou) verrou = 0;
        remplir(titre, h('b', {}, ['fin', 'regles', 'accord'].indexOf(s.phase) >= 0 ? 'Fausse Note' : 'Manche ' + s.manche + ' sur ' + s.total), h('small', {}, s.phase === 'bal' && j ? 'Tu joues ' + instrument(j) : j ? points(j.pos) + (j.fois > 1 ? ', pénalités ×' + j.fois : '') : ''));
        orch.suivre({ morceau: s.morceau, pause: s.pause, voix: voix(), chef: Son.actif, fond: 0 });
        var k = [s.phase, s.cle, s.phase !== 'bal' && s.phase !== 'mot' && j && j.pret, s.moi && s.moi.joue, s.hote, s.joueurs.filter(function (x) { return x.joue; }).length, s.phase === 'bilan' ? s.verres.length : 0].join();
        if (k !== cle) { var neuf = !cle || cle.split(',')[1] !== String(s.cle); cle = k; if (neuf) { verrou = 0; if (s.phase !== 'regles') Orchestre.taireEssai(); } remplir(corps, contenu(s)); el.setAttribute('data-phase', s.phase); if (neuf) window.scrollTo(0, 0); }
        if (s.phase === 'mot') { marquer(s.moi.accuse); valider(s); } if (s.phase === 'role' && signe !== s.cle) { signe = s.cle; Effets.vibrer('alerte'); } battre(); trinquer(s);
      } };
  }

  // ---------- télé ----------
  function tele(s0, live) {
    var S = s0, orch = Orchestre.creer(), sc = D.creer(), cle = null, dit = h('p.dit'), curseur = h('i'), avance = h('div.fn-avance', {}, curseur), affiche = null, pas = null; Moment.o = orch;
    var el = h('div.tv.fn-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), dit, sablier()), sc.el, avance);
    function voix() { var m = S.morceau; return m ? S.muets.map(function (x) { var i = m.ordre.indexOf(x.id); return { inst: x.inst, canon: 0, faux: x.faux, joue: function (n) { return n.q === i && i >= 0 ? 0.9 : 0; } }; }) : []; }
    function enseigne(titre, texte, plus) { return h('div.fn-enseigne', {}, h('h1', {}, titre), texte ? h('p', {}, texte) : null, plus || null); }
    // Les moments du bal, colorés sur une seule ligne : on voit venir le tour de chant et la fin.
    function tracer() { var p = orch.programme(); if (!p) return; var T = p.t, f = T.fin; [['ref', T.debut, T.ref], ['un', T.ref, T.tour], ['tour', T.tour, T.deux], ['deux', T.deux, T.fin]].forEach(function (x) { avance.appendChild(h('span.' + x[0], { style: 'left:' + x[1] / f * 100 + '%;width:' + (x[2] - x[1]) / f * 100 + '%' })); }); }
    function panneau(s, M) {
      var p = s.phase, q = M && M.quoi, j;
      if (p === 'accord') { j = M && M.solo !== null && trouver(s, M.solo); return j ? enseigne(j.nom, instrument(j)) : enseigne('L’orchestre se présente', 'Retenez l’instrument de chacun. On n’entend pas quelqu’un ? Montez son volume.'); }
      if (p === 'bal') {
        if (q === 'compte') return enseigne(s.air, s.sp ? s.sp.icone + ' ' + s.sp.nom : 'Prêts ?'); if (q === 'ref') return enseigne('Pour l’instant, tout est juste', 'Retenez bien cet air.');
        if (q === 'solo') { j = trouver(s, M.solo); return enseigne('Chut… Solo de ' + (j ? j.nom : ''), M.rang + 1 < s.morceau.ordre.length ? 'Ensuite, ' + nom(s, s.morceau.ordre[M.rang + 1]) : 'Et ensuite, tous ensemble'); }
        if (q === 'un') return enseigne('Levez-vous !', 'Une fausse note s’est glissée dans l’orchestre. Approchez l’oreille des téléphones.'); return enseigne('Dernière chance d’écouter', 'La fausse note revient toujours chez son propriétaire.');
      }
      if (p === 'regles') return h('div.fn-tableau', {}, h('h1', {}, 'Fausse Note'), regles(), h('p.fn-conseil', {}, '🔊 Volume à fond. 📵 On approche l’oreille, jamais le téléphone.'), h('p.reponses', {}, s.joueurs.filter(function (x) { return x.joue; }).map(function (x) { return jetonJoueur(x, x.pret || x.bot ? '.ok' : ''); })));
      if (p === 'role') return enseigne(s.air, s.sp ? null : 'Regardez votre carte, sans la montrer.', speciale(s)); if (p === 'mot') return enseigne('Qui jouait faux ?', 'Débattez, puis accusez sur vos téléphones.');
      if (p === 'proces') return h('div.fn-tableau.fn-large', {}, h('h1', {}, s.parole), plaidoyer(s, s.joueurs.length > 6 ? 3 : 6));
      if (p === 'verite') return h('div.fn-tableau.fn-aveu', {}, h('span.fn-note', { svg: D.note(true) }), h('div', {}, h('h1', {}, s.parole), h('p', {}, (s.resultat.majorite ? s.resultat.titre + ' ' : '') + s.resultat.sousTitre)));
      if (p === 'bilan') return h('div.fn-tableau.fn-large' + (s.joueurs.length > 6 ? '.fn-serre' : ''), {}, h('h1', {}, s.resultat.titre), s.resultat.remarque ? h('p.fn-remarque', {}, s.resultat.remarque) : null, h('div.fn-deux', {}, bilan(s), h('div', {}, D.trajet(s, s.resultat), verres(s)))); if (p === 'fin') return h('div.fn-tableau' + (s.classement.length > 4 ? '.fn-large.fn-double' : '') + (s.classement.length > 6 ? '.fn-court' : ''), {}, podium(s)); return null;
    }
    function battre() {
      var s = S, M = moment(s), k = [s.phase, s.cle, M ? M.quoi + M.rang : '', s.phase === 'regles' ? s.joueurs.map(function (j) { return +j.pret; }).join('') : '', s.phase === 'bilan' ? JSON.stringify(s.verres) : ''].join();
      if (k !== affiche) { affiche = k; remplir(sc.panneau, panneau(s, M)); var ids = M && M.quoi === 'solo' ? [M.solo] : s.phase === 'proces' ? s.accuses : s.phase === 'verite' ? s.coupables : null; sc.eclairer(ids); }
      if (!M || s.pause || M.quoi === 'fin') { if (pas !== null) { pas = null; sc.repos(); } return; }
      if (s.phase === 'bal') curseur.style.transform = 'translateX(' + Math.max(0, Math.min(100, M.t / M.p.t.fin * 100)).toFixed(2) + '%)';
      // Le temps en cours : la partition le donne, même quand l'orchestre s'emballe.
      var n = pas === null ? -1 : pas; if (n >= 0 && M.p.heure(-M.p.avant, n) > M.t + 0.5) n = -1; while (M.p.heure(-M.p.avant, n + 1) <= M.t && n < 2000) n++; if (n !== pas) { pas = n; if (n >= 0) sc.battre(n, M.quoi === 'compte' ? [] : M.quoi === 'solo' ? [M.solo] : null); }
    }
    orch.demarrer(); var tic = setInterval(battre, 60);
    return { el: el, fin: function () { clearInterval(tic); orch.fin(); if (Moment.o === orch) Moment.o = null; }, maj: function (s) {
      S = s; dit.textContent = s.pause ? 'Pause' : s.phase === 'fin' || !s.manche ? '' : 'Manche ' + s.manche + ' sur ' + s.total + (s.air ? ' : ' + s.air : ''); orch.suivre({ morceau: s.morceau, pause: s.pause, voix: voix(), chef: true, fond: s.sp && s.sp.id === 'pianissimo' ? 0.05 : 0.11 });
      sc.asseoir(s); var k = s.phase + s.cle; if (k !== cle) { cle = k; pas = null; while (avance.children.length > 1) avance.removeChild(avance.lastChild); if (s.phase === 'bal') tracer(); el.setAttribute('data-phase', s.phase); affiche = null; } battre();
    } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.pupitre, assez = s.joueurs.length >= 3;
    return h('div', {}, assez ? h('p', {}, h('b', {}, 'À ' + s.joueurs.length + ' : '), s.total + ' manches, environ ' + s.minutes + ' minutes. Prévoyez de la place pour marcher.') : h('p', {}, 'Dès 3 joueurs, encore mieux à 5 ou plus. Chacun son téléphone, avec le son.'),
      hote ? [h('label', {}, 'Les fausses notes'), rang([{ v: 'criante', t: 'Criantes' }, { v: 'franche', t: 'Franches' }, { v: 'discrete', t: 'Discrètes' }, { v: 'adapte', t: 'S’adaptent à vous' }], r.faute, regler('faute')), h('p.note', {}, r.faute === 'adapte' ? 'Si vous trouvez trop souvent, elles se font plus rares à la manche suivante. Et l’inverse.' : r.faute === 'criante' ? 'Une note sur deux, et elle tremble. Personne n’a besoin d’oreille musicale.' : r.faute === 'franche' ? 'Une note sur trois environ.' : 'Une seule par mesure. Pour les oreilles fines.'),
        h('label', {}, 'Manches spéciales'), rang([{ v: true, t: '🎩 Avec' }, { v: false, t: 'Sans' }], r.speciales, regler('speciales')), h('p.note', {}, 'Dès la deuxième manche : musique chuchotée, orchestre qui s’emballe, canon, somnambule, et deux fausses notes à partir de ' + s.minDuo + ' joueurs.')] : h('p.note', {}, 'Monte le son de ton téléphone : c’est lui, l’instrument.'));
  }
  return { icone: '🎻', affiche: D.affiche, depart: 'Accorder l’orchestre', duree: 'Durée', trinque: 'Une pénalité par manche : la fausse note démasquée, ou l’oreille la plus égarée.', signature: function (s) { return JSON.stringify([s.pupitre, s.minutes, s.total, s.joueurs.length]); }, etiquette: function (j, s) { return j.bot ? 'joueur IA' : j.id === s.hote ? 'hôte' : j.portrait; }, attente: attente, telephone: telephone, tele: tele };
})();
