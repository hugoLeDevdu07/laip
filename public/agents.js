// Agents dormants, côté écrans. Le dossier secret s'ouvre de partout : l'accueil, une salle d'attente, le menu de n'importe quel jeu, la barre de réactions.
// Un texte secret n'est dans la page que tant que le doigt reste posé dessus. Tout le reste a la même allure chez tout le monde : un voisin n'apprend rien.
var Modules = window.Modules || {};
var Agents = (function () {
  var o = {}, live = null, moi = null, tele = false, racine = null, ou = null, signe = '', tenu = false, enRetard = false, file = [], affichee = null, puce = null, coches = {}, phaseVue = null, jouait = false, repris = null, finA = 0, finDe = null, vise = null, accusait = false, choisissait = false, rappelVu = '', autoVu = 0, communVu = '', recuA = 0, bandeau = null, vus = 0;
  function maj(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  // « de Tom », « d’Ada », mais « de Yanis ».
  function de(nom) { var n = nom.normalize('NFD').toLowerCase(); return (/^([aeiou]|y[^aeiou])/.test(n) ? 'd’' : 'de ') + nom; }
  // En français, « ? », « ! », « : » et les guillemets ne partent jamais seuls à la ligne.
  function propre(el) { var t = document.createTreeWalker(el, 4), n; while ((n = t.nextNode())) { var x = n.data.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); if (x !== n.data) n.data = x; } return el; }
  function etoiles(n) { return h('span.ag-etoiles', { 'aria-label': 'Niveau ' + n }, '★★★'.slice(0, n), h('i', {}, '★★★'.slice(n))); }
  function points(n) { return n + ' point' + (Math.abs(n) > 1 ? 's' : ''); }
  function signeDe(n) { return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; }
  function mienne() { return live && live.agents && live.agents.moi; }
  function faire(b) { return api('/api/agents', b).catch(function (e) { dire(e.code ? e.message : 'Le PC ne répond plus. Vérifie le Wi-Fi.', 4500); return null; }); }
  // Un moment où l'on peut quitter le jeu des yeux : l'accueil, une salle d'attente, un podium, une pause, un moment de réaction.
  function calme() { var s = live && live.salon; return !s || s.phase === 'attente' || s.phase === 'fin' || !!s.pause || !!s.reagir; }
  // Un message commun ne s'affiche jamais par-dessus un résultat ni devant un podium qui vient d'apparaître.
  function libre() { var s = live && live.salon; return !s || s.phase === 'attente' || s.phase === 'fin' && Date.now() - finA > 12000; }
  // Chaque jeu dit sur la page quand c'est à ce joueur d'agir. Sans cette indication, toute phase de jeu compte.
  function aMoi() { var e = document.body.getAttribute('data-etat'); return e ? e === 'joue' : !calme(); }
  function duree(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60); return s >= 3600 ? Math.floor(s / 3600) + ' h ' + ('0' + m % 60).slice(-2) : s >= 600 ? m + ' min' : m + ':' + ('0' + s % 60).slice(-2); }
  function temps(reste, avant, apres) { var e = h('span.ag-temps'); e.fin = Date.now() + reste; e.dire = function () { e.textContent = (avant || '') + duree(e.fin - Date.now()) + (apres || ''); }; e.dire(); return e; }
  setInterval(function () { [].forEach.call(document.querySelectorAll('.ag-temps'), function (e) { if (e.dire) e.dire(); }); }, 500);

  // ---------- un texte qu'on ne lit qu'en gardant le doigt dessus ----------
  var lacher = null; document.addEventListener('visibilitychange', function () { if (lacher) lacher(); }); // le téléphone se verrouille : le texte part avec
  // Il apparaît dans une bulle juste au-dessus du doigt, qui sinon le cacherait. Une page qu'on fait défiler ne montre rien au passage.
  function secret(texte, aide, plus, aLaLecture) {
    var e = h('div.ag-secret' + (plus || ''), { role: 'button', tabindex: 0, 'aria-label': 'Garde le doigt posé pour lire' }, h('i'), h('i.court'), h('small', {}, '👆 Garde le doigt ici pour lire')), bulle = null, bientot = null;
    function montrer(y) {
      if (bulle) return; tenu = true; lacher = cacher; e.classList.add('lu'); bulle = propre(h('div.ag-bulle', {}, h('p', {}, maj(texte) + '.'), aide ? h('small', {}, aide) : null, aLaLecture ? aLaLecture() : null)); e.appendChild(bulle); Effets.vibrer('touche');
      var c = e.closest('.feuille'), haut = e.getBoundingClientRect().top - (c ? c.getBoundingClientRect().top : 0); if (haut + y - 46 < bulle.offsetHeight) bulle.style.top = y + 40 + 'px'; else bulle.style.bottom = e.offsetHeight - y + 40 + 'px';
    }
    function cacher() { clearTimeout(bientot); bientot = null; if (!bulle) return; bulle.remove(); bulle = null; tenu = false; e.classList.remove('lu'); if (enRetard) { enRetard = false; signe = ''; setTimeout(peindre, 60); } }
    e.addEventListener('pointerdown', function (x) { if (x.button) return; var y = x.clientY - e.getBoundingClientRect().top; try { e.setPointerCapture(x.pointerId); } catch (z) { /* vieux navigateur */ } clearTimeout(bientot); bientot = setTimeout(function () { montrer(y); }, 130); });
    e.addEventListener('touchmove', function (x) { if (bulle && x.cancelable) x.preventDefault(); }, { passive: false }); // un doigt qui tremble ne fait pas défiler la page pendant la lecture
    ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(function (n) { e.addEventListener(n, cacher); });
    e.addEventListener('keydown', function (x) { if (x.key === ' ' || x.key === 'Enter') { x.preventDefault(); montrer(e.offsetHeight); } }); e.addEventListener('keyup', cacher);
    e.addEventListener('contextmenu', function (x) { x.preventDefault(); }); return e;
  }
  function visages(l, prendre, choisi) { return h('div.ag-visages', {}, l.map(function (j) { return h('button', { type: 'button', 'aria-pressed': choisi ? String(!!choisi(j)) : null, onclick: function () { prendre(j); } }, jetonJoueur(j), h('b', {}, j.nom)); })); }
  function bouton(texte, action, classe, off) { return h('button.' + (classe || 'principal'), { type: 'button', disabled: !!off, onclick: function (e) { var b = e.currentTarget; b.disabled = true; var r = action(b); if (r && r.then) r.then(function () { b.disabled = false; }); else b.disabled = false; } }, texte); }
  function retour(vers) { return bouton('‹ Retour', function () { ou = vers || null; forcer(); }, 'lien'); }
  function autres() { return live.agents.agents.filter(function (a) { return !a.moi; }); }

  // ---------- le dossier ----------
  function contenu() {
    var A = live.agents, M = A && A.moi; if (!A || A.revelation) return h('p.vide', {}, 'Plus aucune mission en cours.'); if (!M) return inviter(A);
    if (M.accusation) return tranche(M.accusation); if (ou && ou.issue) return issue(ou);
    if (ou && ou.accuser) return ou.qui ? confirmer(ou.qui) : quiAccuser(); if (ou === 'gens' && M.mission && M.mission.etat === 'active') return temoins(M); if (ou === 'chef') return chef(A);
    return [tete(A, M), M.questions.map(question), M.devine.slice(0, 1).map(deviner), A.message ? message(A.message) : null, A.etat === 'close' ? cloture(A) : mission(M), A.etat === 'cours' ? denoncer(M) : null, nouvelles(M), prises(A), regles(M), pied(A)];
  }
  function tete(A, M) {
    return h('div.ag-tete', {}, h('div', {}, h('b', {}, M.points), h('small', {}, Math.abs(M.points) > 1 ? 'points' : 'point')), h('p', {}, A.finale && A.etat === 'cours' ? h('b.ag-double', {}, '⏱ Tout compte double') : null,
      A.etat === 'close' ? 'Missions terminées' : A.reste !== null ? temps(A.reste, 'Fin dans ') : 'Jusqu’à la révélation', h('br'), h('small', {}, M.attente ? (M.attente > 1 ? M.attente + ' missions attendent' : 'Une mission attend') + ' un témoin' : 'Toi seul vois tes points')));
  }
  function question(q) {
    function rep(r) { return function () { return faire({ type: 'temoin', cle: q.cle, rep: r }); }; }
    return h('section.ag-carte.ag-question', {}, h('h3', {}, q.cible ? '🙋 On t’a peut-être eu' : '🙋 Tu étais là, paraît-il'), h('p', {}, 'Un agent dit avoir réussi ceci' + (q.il > 1 ? ', il y a ' + q.il + ' minutes' : '') + ' :'), h('p.ag-citation', {}, maj(q.vu) + '.'), h('p', {}, q.cible ? 'C’est vraiment arrivé ?' : 'Tu l’as vu ou entendu ?'),
      h('div.ag-paire', {}, bouton('Oui', rep('oui'), 'secondaire.oui'), bouton('Non', rep('non'), 'secondaire.non')), bouton(q.cible ? 'Je ne sais plus' : 'Je n’ai pas fait attention', rep('sais'), 'lien'), h('p.note', {}, 'Un « non » envoie l’affaire devant toute la table à la révélation. Si elle croit l’agent, ' + (q.cible ? 'ton mensonge te coûte 2 points.' : 'ses points comptent.')));
  }
  function deviner(d) {
    function dis(qui) { return faire({ type: 'deviner', cle: d.cle, qui: qui }).then(function (r) { if (r && r.ok !== null && r.ok !== undefined) dire(r.ok ? '🎯 Bien vu ! +1' : '🙈 Raté : −1. Tu le sauras à la révélation.', 4000); }); }
    return h('section.ag-carte', {}, h('h3', {}, '🤔 Qui t’a eu ?'), h('p.ag-citation', {}, maj(d.vu) + '.'), visages(autres(), function (j) { dis(j.id); }), bouton('Aucune idée', function () { return dis(null); }, 'lien'), h('p.note', {}, 'Juste : +1. Faux : −1. Aucune idée : 0.'));
  }
  function message(m) { return h('section.ag-carte.ag-message', {}, h('h3', {}, '📡 Message intercepté' + (m.il > 1 ? ', il y a ' + m.il + ' min' : '')), h('p', {}, 'Une seule de ces missions est vraie, et l’un de vous l’a en ce moment.'), h('ul', {}, m.textes.map(function (t) { return h('li', {}, maj(t)); }))); }

  // La première carte lue lance la minute, chez LAIP comme à l'écran. Le temps reste en haut du dossier, et dans la bulle pendant la lecture.
  function compte(c) {
    if (c.reste === null) return h('p.ag-compte' + (c.rappels ? '.presse' : ''), {}, c.rappels ? '⏳ Tes cartes t’attendent. Lis-en une : tu auras ensuite une minute pour choisir.' : '⏳ Dès que tu lis une carte, tu as une minute pour choisir.');
    var t = temps(c.reste, '⏳ '), e = h('p.ag-compte.lance', {}, t, h('small', {}, 'À zéro, LAIP te donne la plus facile.')), dire = t.dire; t.dire = function () { dire(); e.classList.toggle('presse', t.fin - Date.now() < 15000); }; t.dire(); return e;
  }
  function lecture() {
    var c = mienne() && mienne().choix; if (!c) return null; if (c.reste === null) api('/api/agents', { type: 'lire' }).catch(function () { /* la prochaine lecture recommencera */ });
    return temps(c.reste === null ? c.duree : Math.max(0, c.reste - (Date.now() - recuA)), '⏳ ', ' pour choisir');
  }
  function mission(M) {
    var m = M.mission, x = m && m.interceptee; if (!m && M.cartes) return h('section.ag-carte', {}, h('h3', {}, '🗂️ Choisis ta mission'), compte(M.choix), M.cartes.map(function (c, i) { return h('div.ag-choix', {}, h('div.ag-ligne', {}, etoiles(c.n), h('b', {}, signeDe(c.pts)), bouton('Je la prends', function () { return faire({ type: 'choisir', i: i }).then(function (r) { if (r) forcer(); }); }, 'petit')), secret(c.texte, c.aide, '', lecture)); }), h('p.note', {}, 'Lis les trois, choisis-en une. Personne d’autre ne la verra.'));
    if (!m) return h('section.ag-carte', {}, h('h3', {}, '🛋️ Fais-toi oublier'), h('p', {}, temps(M.repos, 'Ta prochaine mission arrive dans ', '.')), h('p.note', {}, 'En attendant, personne ne peut te dénoncer.'));
    // Vue de côté, la carte est la même pour tous : ce qui distingue cette mission (sa cible, la prime, le changement gratuit) ne se lit que doigt posé.
    var plus = m.etat === 'planque' ? m.jeu ? 'LAIP a vu la partie démarrer : pas besoin de témoin.' : m.cible ? m.cible.nom + ' dira ensuite si c’est vrai.' : 'Une des personnes cochées dira ensuite si c’est vrai.'
      : x ? 'Elle est dans le message intercepté ! Réussis-la quand même : ' + signeDe(m.prime) + ' de prime. Ou changes-en, c’est gratuit.' : m.gratuit ? 'Tu peux en changer sans rien perdre.' : '';
    return h('section.ag-carte.ag-enCours', {}, h('h3', {}, m.etat === 'planque' ? '🤫 Reste naturel' : '🎯 Ta mission'), h('div.ag-ligne', {}, etoiles(m.n), h('b', {}, signeDe(m.pts))), secret(m.texte, [m.aide, plus].filter(Boolean).join(' '), '.grand'),
      m.etat === 'planque' ? [h('p', {}, temps(m.reste, 'Encore ', ' à ne pas te trahir. On peut toujours te dénoncer.')), h('p.note', {}, 'Ensuite, elle est à l’abri. Un témoin dira en secret si c’est vrai.')]
        : [bouton('✔ C’est fait', function () { if (m.jeu) return dire('LAIP le verra tout seul dès que la partie démarrera.', 4000); if (m.cible) return faire({ type: 'fait' }); coches = {}; ou = 'gens'; forcer(); }), confirme('Changer de mission', m.gratuit ? 'Gratuit cette fois. Touche encore' : 'Ça coûte 1 point. Touche encore', function () { return faire({ type: 'changer' }); })]);
  }
  function confirme(texte, sur, action) { return bouton(texte, function (b) { if (!b.sur) { b.sur = 1; b.textContent = sur; setTimeout(function () { b.sur = 0; b.textContent = texte; }, 3500); return; } return action(); }, 'lien'); }
  function temoins() {
    var l = autres(), il = Math.min(2, l.length), n = l.filter(function (a) { return coches[a.id]; }).length;
    return h('section.ag-carte', {}, h('h3', {}, '👀 Qui était là ?'), h('p', {}, 'Coche tous ceux qui ont pu voir. LAIP en interrogera un au hasard, sans dire que c’est toi.'), visages(l, function (j) { coches[j.id] = !coches[j.id]; forcer(); }, function (j) { return coches[j.id]; }),
      bouton(n < il ? 'Coche au moins ' + il + ' personne' + (il > 1 ? 's' : '') : '✔ C’est fait', function () { return faire({ type: 'fait', gens: l.filter(function (a) { return coches[a.id]; }).map(function (a) { return a.id; }) }).then(function (r) { if (r) { ou = null; forcer(); } }); }, 'principal', n < il), retour());
  }

  // ---------- dénoncer ----------
  function denoncer(M) {
    var attend = M.accuserDans > 0; return h('section.ag-carte.ag-denonce', {}, h('h3', {}, '🔦 Quelqu’un est louche ?'), h('p', {}, 'Retrouve sa mission parmi cinq. Juste : +3, et sa mission est perdue. Faux : −2.'), attend ? h('p.attente', {}, temps(M.accuserDans, 'Prochaine dénonciation dans ', '.')) : bouton('Dénoncer quelqu’un', function () { ou = { accuser: 1 }; forcer(); }, 'secondaire'));
  }
  function quiAccuser() { return h('section.ag-carte', {}, h('h3', {}, '🔦 Qui est louche ?'), visages(autres(), function (j) { ou = { accuser: 1, qui: j }; forcer(); }), retour()); }
  function confirmer(j) {
    var f = live.agents.finale ? 2 : 1; return h('section.ag-carte.ag-confirmer', {}, h('div.centre', {}, jetonJoueur(j, '.grand')), h('h3', {}, 'Dénoncer ' + j.nom + ' ?'), h('p', {}, 'Tu verras cinq missions. Une seule est la sienne. Tu as une minute pour valider : à la fin, la mission choisie compte.'), h('ul', {}, h('li', {}, h('b', {}, 'Juste : +' + 3 * f), ', et ' + j.nom + ' perd sa mission.'), h('li', {}, h('b', {}, 'Faux : −' + 2 * f), ', et ' + j.nom + ' gagne ' + f + ' point' + (f > 1 ? 's' : '') + '.')),
      h('p.note', {}, 'Au hasard, on y perd. Dénonce quand tu as vu quelque chose.'), bouton('Voir les cinq missions', function () { return faire({ type: 'accuser', qui: j.id }).then(function (r) { ou = null; if (!r) forcer(); }); }), retour({ accuser: 1 }));
  }
  function tranche(a) {
    var ici = a.contre.id + '|' + a.liste.join('|'), f = a.double ? 2 : 1, choix, valider; if (!vise || vise.de !== ici) vise = { de: ici, i: a.vise };
    function choisir(i) { vise.i = i; [].forEach.call(choix.children, function (x, k) { x.setAttribute('aria-pressed', String(k === i)); }); valider.disabled = false; valider.textContent = 'Valider'; }
    choix = h('div.ag-options', {}, a.liste.map(function (t, i) { return h('button.ag-option', { type: 'button', 'aria-pressed': 'false', onclick: function () { choisir(i); Effets.vibrer('touche'); api('/api/agents', { type: 'viser', i: i }).catch(function () { /* le bouton Valider reste là */ }); } }, maj(t)); }));
    valider = bouton('Choisis une mission', function () { var i = vise.i; return faire({ type: 'trancher', i: i }).then(function (r) { if (r) { ou = { issue: r, nom: a.contre.nom, texte: a.liste[i] }; forcer(); } }); }, 'principal', true); if (vise.i !== null) choisir(vise.i);
    return h('section.ag-carte.ag-tranche', {}, h('div.ag-ligne', {}, jetonJoueur({ emoji: a.contre.emoji, couleur: '#2b5549' }), h('h3', {}, 'La mission ' + de(a.contre.nom) + '\u00a0?'), temps(a.reste)), choix, h('div.ag-valider', {}, valider, h('p.note', {}, 'Juste : +' + 3 * f + '. Faux : −' + 2 * f + '.')));
  }
  function issue(x) {
    var r = x.issue; Effets.vibrer(r.ok ? 'bien' : 'rate'); return h('section.ag-carte.ag-issue' + (r.ok ? '.juste' : '.faux'), {}, h('div.ag-tampon', {}, r.ok ? r.tard ? 'Trop tard' : 'Dans le mille' : 'Raté'), h('p.ag-gain', {}, signeDe(r.pts)), h('p', {}, r.ok ? r.tard ? 'Bonne réponse, mais quelqu’un a été plus rapide. Tu ne perds rien.' : x.nom + ' vient de perdre sa mission.' : 'Ce n’était pas ça. ' + x.nom + ' sait maintenant que tu te méfies, et gagne ' + points(-r.pts / 2) + '.'), bouton('Continuer', function () { ou = null; forcer(); }));
  }

  // ---------- le reste du dossier ----------
  function nouvelles(M) { return M.avis.length ? h('section.ag-avis', {}, h('h3', {}, 'Tes nouvelles'), h('ul', {}, M.avis.slice(0, 4).map(function (a) { return h('li' + (a.bon === true ? '.bon' : a.bon === false ? '.mauvais' : ''), {}, h('span', {}, a.icone), h('span', {}, a.texte), h('small', {}, a.il < 1 ? 'à l’instant' : a.il + ' min')); }))) : null; }
  function prises(A) { return A.prises.length ? h('section.ag-avis', {}, h('h3', {}, 'Flagrants délits'), h('ul', {}, A.prises.map(function (p) { return h('li', {}, h('span', {}, '🔦'), h('span', {}, h('b', {}, p.par), ' a percé la mission ', h('b', {}, de(p.contre)), ' : ' + p.vu + '.'), h('small', {}, p.il < 1 ? 'à l’instant' : p.il + ' min')); }))) : null; }
  function regles(M) {
    return h('details.ag-regles', { open: !M }, h('summary', {}, 'Les règles'), h('ul', {}, h('li', {}, h('b', {}, 'Ta mission. '), 'Tu en choisis une parmi trois, en une minute dès la première carte lue, et tu la réussis dans la vraie vie, pendant que vous jouez à autre chose. ★ vaut 3, ★★ vaut 5, ★★★ vaut 7.'), h('li', {}, h('b', {}, 'C’est fait. '), 'Dis-le ici, puis reste naturel trois minutes. Après, elle est à l’abri, et un témoin confirme en secret.'), h('li', {}, h('b', {}, 'Dénoncer. '), 'Retrouve la mission de quelqu’un parmi cinq : +3. Si tu te trompes : −2, et la personne gagne 1 point. Jouer les louches exprès est donc permis.'), h('li', {}, h('b', {}, 'Mentir ne paie pas. '), 'Si le témoin dit non, toute la table tranche à la fin. Si elle ne te croit pas, tu perds la valeur de la mission.'), h('li', {}, h('b', {}, 'Bon esprit. '), 'Rien de dangereux, rien de méchant, et on ne force jamais personne. Une mission te gêne ? Change-la.')));
  }
  function cloture(A) { return h('section.ag-carte', {}, h('h3', {}, '🎭 Les missions sont terminées'), h('p', {}, A.hote === moi.id ? 'Rassemble tout le monde devant la télé, ou autour d’un téléphone, puis lance la révélation.' : A.nomHote + ' va lancer la révélation quand tout le monde sera là.'), A.hote === moi.id ? revele(A) : null); }
  function revele(A) { return [bouton('Révéler les agents', function () { return faire({ type: 'reveler' }).then(function (r) { if (r) o.fermer(); }); }, 'principal', !!A.empechement), A.empechement ? h('p.note', {}, 'Possible dès que la partie de ' + A.empechement + ' sera finie.') : null]; }
  function pied(A) {
    return h('div.ag-pied', {}, A.hote === moi.id ? bouton('Organiser', function () { ou = 'chef'; forcer(); }, 'secondaire') : h('small', {}, 'Organisé par ' + A.nomHote), confirme('Quitter la mission', 'Touche encore : tes points s’arrêtent là', function () { return faire({ type: 'partir' }).then(function (r) { if (r) { o.fermer(); dire('Tu n’es plus agent.'); } }); }));
  }
  function chef(A) {
    return h('section.ag-carte', {}, h('h3', {}, 'Organiser'), h('p', {}, 'La révélation montre tous les dossiers sur la télé, puis le podium.'), revele(A), A.finale || A.etat !== 'cours' ? null : [bouton('Dernière ligne droite', function () { return faire({ type: 'finale' }).then(function () { ou = null; forcer(); }); }, 'secondaire'), h('p.note', {}, 'Vingt dernières minutes : tout compte double, puis les missions se ferment.')],
      h('h3', {}, 'Les agents'), h('ul.ag-agents', {}, A.agents.map(function (j) { return h('li', {}, jetonJoueur(j), h('b', {}, j.nom), j.moi ? h('small', {}, 'toi') : confirme('Retirer', 'Sûr ?', function () { return faire({ type: 'retirer', qui: j.id }); })); })), confirme('Tout annuler, sans révélation', 'Touche encore : tout sera effacé', function () { return faire({ type: 'annuler' }).then(function (r) { if (r) o.fermer(); }); }), retour());
  }
  function inviter(A) { return h('div', {}, h('p', {}, A.etat === 'close' ? 'Les missions viennent de se terminer. Tu pourras jouer la prochaine fois.' : pluriel(A.n, 'agent') + ' sont en mission, ici même. Tu peux les rejoindre maintenant : tu pars avec autant de points que le moins avancé.'), A.etat === 'close' ? null : bouton(A.connu ? 'Reprendre du service' : 'Devenir agent', function () { return faire({ type: 'entrer' }); }), regles(null)); }

  // ---------- ouvrir, repeindre, refermer ----------
  function ouvrir() { ranger(); ou = repris; repris = null; signe = ''; racine = h('div.ag-dossier'); o.feuille('Dossier secret', racine); racine.parentNode.classList.add('ag-feuille'); phaseVue = live.salon ? live.salon.cle : null; jouait = aMoi(); peindre(); Effets.vibrer('touche'); }
  function forcer() { signe = ''; var f = racine && racine.parentNode; peindre(); if (f) f.scrollTop = 0; }
  function ouverte() { return !!(racine && racine.isConnected); }
  // Pendant une dénonciation, ce qui arrive aux autres ne redessine pas l'écran sous le doigt : seul le temps restant est remis à l'heure.
  function peindre() {
    if (!ouverte()) return; var A = live.agents, a = A && A.moi && A.moi.accusation, k = JSON.stringify(a ? [a.contre, a.liste, a.double] : [A, ou], function (c, v) { return c === 'reste' || c === 'accuserDans' && v > 0 || c === 'repos' && v > 0 || c === 'il' && v > 1 ? (v === null ? null : 1) : v; });
    if (k === signe) { var c = A && A.moi && A.moi.choix, e = a ? racine.querySelector('.ag-tranche .ag-temps') : c && c.reste !== null && racine.querySelector('.ag-compte .ag-temps'); if (e) e.fin = Date.now() + (a || c).reste; return; } if (tenu) { enRetard = true; return; } signe = k;
    var n = A && A.moi && A.moi.avis[0], x = A && A.moi && A.moi.mission, donnee = choisissait && x && x.auto; if ((accusait && !a || donnee) && n && n.icone === '⌛') dire(n.texte, 6000); accusait = !!a; choisissait = !!(A && A.moi && A.moi.cartes); // la minute s'est terminée sous ses yeux
    if (A && A.moi) { vus = A.moi.dernierAvis; communVu = commun(A).join('/'); garder(); } remplir(racine, contenu()); propre(racine); if (donnee) racine.parentNode.scrollTop = 0; // sa nouvelle mission est en haut
  }
  // Un message commun pas encore lu allume la pastille de tout le monde en même temps : elle ne désigne personne.
  function commun(A) { return [A.message ? A.message.textes.join('|') : null, A.finale ? 'x2' : null].filter(Boolean); }
  function garder() { try { localStorage.setItem('laip-agents', JSON.stringify([live.agents.id, vus, communVu])); } catch (e) { /* navigation privée */ } }
  function relire() { try { var v = JSON.parse(localStorage.getItem('laip-agents') || '[]'); if (live.agents && v[0] === live.agents.id) { vus = Math.max(vus, v[1] || 0); communVu = v[2] || communVu; } else { vus = 0; communVu = ''; } } catch (e) { vus = 0; } }
  // Quelque chose attend : une carte à choisir, une question, une nouvelle. La même pastille pour tout.
  function appels() { var A = live && live.agents, M = A && A.moi; if (!M || A.revelation) return 0; return M.questions.length + M.devine.length + (M.cartes && !M.mission ? 1 : 0) + (M.accusation ? 1 : 0) + (M.dernierAvis > vus ? 1 : 0) + (commun(A).some(function (x) { return communVu.indexOf(x) < 0; }) ? 1 : 0) + (A.etat === 'close' && A.hote === moi.id ? 1 : 0); }

  // ---------- les portes d'entrée ----------
  function porte(classe, texte) { return h('button.' + classe, { type: 'button', 'aria-label': 'Ouvrir mon dossier secret', onclick: ouvrir }, h('span', {}, '🕶️'), texte ? h('b', {}, texte) : null, h('em')); }
  function visible() { var A = live && live.agents; return !!(A && !A.revelation && moi && !tele); }
  function placerPuce() {
    var bas = document.querySelector('.ac-bas'), la = visible() && !live.salon && bas && bas.style.display !== 'none'; if (!la) { if (puce) { puce.remove(); puce = null; } document.body.classList.remove('ag-avec-puce'); return; }
    if (!puce) puce = porte('ag-puce', ' '); if (puce.parentNode !== bas) bas.insertBefore(puce, bas.firstChild); document.body.classList.add('ag-avec-puce');
    var A = live.agents, t = !A.moi ? (A.etat === 'close' ? 'Des agents se cachaient ici' : 'Des agents sont en mission. Rejoindre ?') : A.etat === 'close' ? (A.hote === moi.id ? 'Révéler les agents' : 'Missions terminées') : 'Dossier secret'; if (puce.children[1].textContent !== t) puce.children[1].textContent = t;
  }
  // Dans la barre de réactions, posée par reactions.js pendant les moments calmes de tous les jeux.
  function boutonReaction() { return visible() && live.agents.moi ? porte('ag-ouvre') : null; }
  // En tête du menu de chaque jeu, et dans les salles d'attente.
  function ligne() { return visible() ? porte('ag-entree', live.agents.moi ? 'Dossier secret' : 'Des agents sont en mission') : null; }

  // ---------- les messages communs ----------
  var DITS = { message: ['📡', 'Message intercepté', null], rappel: ['🕶️', 'Agents, à vos dossiers', 'Tout le monde regarde le sien en même temps : c’est le moment d’être discret.'], finale: ['⏱', 'Dernière ligne droite', 'Les points comptent double jusqu’à la fin des missions.'], close: ['🎭', 'Fin des missions', 'Rendez-vous devant la télé pour la révélation.'],
    cartes: ['🗂️', 'Choisis ta mission', 'Trois cartes t’attendent dans ton dossier. Sans mission, tu ne marques rien.'], auto: ['⌛', 'Ta mission est choisie', 'Le temps est écoulé : LAIP t’a donné la plus facile des trois. Va la lire.'] };
  function recevoir(m) { file.push({ m: m, a: Date.now() }); suite(); }
  // Deux mots pour ce seul téléphone : personne n'a encore lu une carte, ou le temps vient de choisir. Tirés de l'état reçu, ils arrivent aussi à un téléphone qui dormait.
  function rappeler() {
    var A = live.agents, M = A && A.moi, c = M && M.choix, m = M && M.mission, n = c && c.reste === null && c.rappels ? A.id + '/' + M.cartes[0].texte + '/' + c.rappels : '';
    if (n && n !== rappelVu) { rappelVu = n; if (!ouverte() && !file.some(function (x) { return x.m.k === 'cartes'; })) recevoir({ k: 'cartes' }); }
    if (m && m.auto && m.cle !== autoVu) { autoVu = m.cle; if (!ouverte() && M.dernierAvis > vus) recevoir({ k: 'auto' }); }
  }
  function perime(k) { var M = mienne(); return k === 'cartes' ? !(M && M.choix && M.choix.reste === null) : k === 'auto' ? !(M && M.mission && M.mission.auto) : false; }
  function suite() {
    file = file.filter(function (x) { return Date.now() - x.a < 10 * 60000 && !perime(x.m.k); }); if (affichee || !file.length || !libre() || tele && live && live.agents === null) return;
    var m = file.shift().m, d = DITS[m.k]; if (!d) return; if (ouverte() && !tele) { signe = ''; return peindre(); }
    affichee = h('div.ag-annonce' + (tele ? '.ag-geante' : ''), { role: 'status' }, h('span.ag-icone', {}, d[0]), h('div', {}, h('b', {}, d[1]), m.textes ? [h('p', {}, 'L’un de vous a une de ces missions. Les deux autres sont fausses.'), h('ul', {}, m.textes.map(function (t) { return h('li', {}, maj(t)); }))] : h('p', {}, d[2])), tele ? null : h('div.ag-actions', {}, h('button.petit', { type: 'button', onclick: function () { ranger(); ouvrir(); } }, 'Mon dossier'), h('button.lien', { type: 'button', onclick: ranger }, 'Plus tard')));
    document.body.appendChild(propre(affichee)); if (tele) Son.jouer([[523, 0], [392, 0.16], [523, 0.32]]); else Effets.vibrer([90, 60, 90]); setTimeout(ranger.bind(null, affichee), m.textes ? 20000 : 11000);
  }
  function ranger(e) { if (!affichee || e && e.nodeType && e !== affichee) return; affichee.remove(); affichee = null; }

  // ---------- la télé, au repos ----------
  function bande() {
    var A = live && live.agents, s = live && live.salon, place = document.querySelector('.accueil-tv > div'), la = A && !A.revelation && place && (!s || s.phase === 'attente'); if (!la) { if (bandeau) { bandeau.remove(); bandeau = null; } return; }
    if (!bandeau) bandeau = h('div.ag-bandeau'); if (bandeau.parentNode !== place) place.appendChild(bandeau); place.classList.toggle('ag-serre', place.querySelectorAll('.invite').length > 6); var p = A.prises[0], k = JSON.stringify([A.n, A.reussies, A.demasques, A.etat, A.finale, p && p.vu]); if (bandeau.k === k) return; bandeau.k = k;
    remplir(bandeau, h('span', {}, '🕶️'), h('b', {}, A.etat === 'close' ? 'Missions terminées. Place à la révélation.' : pluriel(A.n, 'agent') + ' en mission, ici même'), A.etat === 'close' ? null : h('span', {}, pluriel(A.reussies, 'mission') + ' à l’abri'), A.demasques ? h('span', {}, pluriel(A.demasques, 'flagrant') + (A.demasques > 1 ? ' délits' : ' délit')) : null, A.finale && A.etat === 'cours' ? h('b.ag-double', {}, 'Points doublés') : null, p && A.etat === 'cours' ? h('i', {}, '🔦 ' + p.par + ' a percé la mission ' + de(p.contre) + ' : ' + p.vu) : null);
  }

  // Appelé à chaque nouvelle du PC, quel que soit l'écran.
  function suivre(l, m, estTele) {
    live = l; moi = m; tele = estTele; recuA = Date.now(); var salon = live.salon, f = salon && salon.phase === 'fin' ? salon.id + ':' + salon.cle : null; if (f !== finDe) { finDe = f; finA = Date.now(); if (f) setTimeout(suite, 12100); }
    if (affichee && (!libre() || !live.agents || live.agents.revelation)) ranger();
    if (tele) { bande(); suite(); return; } if (!moi) { placerPuce(); return; } relire();
    var s = live.salon, cle = s ? s.cle : null;
    if (ouverte()) { // c'est à ce joueur d'agir : le dossier se range tout seul, et rouvrira au même endroit
      var a = !!s && !calme() && aMoi(), neuf = a && (!jouait || cle !== phaseVue); phaseVue = cle; jouait = a;
      if (neuf) { repris = ou; o.fermer(); tenu = false; dire(mienne() && mienne().accusation ? 'À toi de jouer ! Ta dénonciation t’attend.' : 'À toi de jouer ! Ton dossier est rangé.', 2500); } else peindre();
    } else tenu = false;
    placerPuce(); if (live.agents && !live.agents.revelation) rappeler(); var n = appels(), b = document.querySelector('.barre-reactions'); if (b && !!b.querySelector('.ag-ouvre') !== !!(visible() && live.agents.moi)) Reactions.repeindre();
    document.body.classList.toggle('ag-appelle', n > 0); if (!live.agents || live.agents.revelation) { file = []; if (affichee) ranger(); } suite();
  }
  return { brancher: function (x) { o = x; }, suivre: suivre, recevoir: recevoir, ouvrir: ouvrir, boutonReaction: boutonReaction, ligne: ligne, secret: secret, maj: maj, de: de, propre: propre, signe: signeDe, points: points, bouton: bouton, regles: regles };
})();

// ---------- la partie : recrutement, briefing, puis révélation ----------
Modules.agents = (function () {
  var D = AgentsDessin, HEURES = [{ v: 1, t: '1 heure' }, { v: 2, t: '2 heures' }, { v: 3, t: '3 heures' }, { v: 0, t: 'Toute la soirée' }];
  var ETAPES = [['🗂️', 'Choisis une mission', 'Trois cartes, toi seul les lis, une minute pour choisir. Plus elle est folle, plus elle rapporte.'], ['🎯', 'Réussis-la en vrai', 'Pendant que vous jouez à autre chose. Personne ne doit comprendre.'], ['🤫', 'Déclare-la, puis reste naturel', 'Trois minutes à tenir, et elle est à l’abri. Un témoin confirmera.'], ['🔦', 'Quelqu’un est louche ?', 'Retrouve sa mission parmi cinq : +3. Si tu te trompes : −2.']];
  function qui(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0] || { nom: '?', emoji: '·', couleur: '#888' }; }
  function etapes() { return h('ol.ag-etapes', {}, ETAPES.map(function (e) { return h('li', {}, h('span', {}, e[0]), h('div', {}, h('b', {}, e[1]), h('small', {}, e[2]))); })); }
  function litige(s) {
    var l = s.litige, i = l.issue; return h('div.ag-affaire', {}, h('p.ag-numero', {}, 'Affaire ' + l.n + ' sur ' + l.sur), h('div.ag-face', {}, jetonJoueur(l.agent, '.grand'), h('div', {}, h('b', {}, l.agent.nom), h('span', {}, ' affirme avoir réussi :'))), h('p.ag-citation', {}, Agents.maj(l.vu) + '.'),
      h('p', {}, l.temoin ? [h('b', {}, l.temoin.nom), ' dit que non.'] : l.rep === 'sais' ? 'Personne ne se souvient.' : 'Aucun témoin n’a répondu.'), i ? [h('div.ag-tampon' + (i.etat === 'pascru' ? '.rouge' : ''), {}, { cru: 'On y croit', pascru: 'Pipeau', moitie: 'Doute' }[i.etat]), h('p.ag-gain' + (i.pts < 0 ? '.moins' : ''), {}, Agents.signe(i.pts)), i.parjure ? h('p', {}, i.parjure + ' perd 2 points pour faux témoignage.') : h('p', {}, i.oui + ' pour, ' + i.non + ' contre')] : null);
  }
  function dossier(s) {
    var d = s.dossier, b = d.bilan; return h('div.ag-chemise', { style: '--c:' + d.couleur }, h('div.ag-onglet', {}, 'Dossier ' + d.n + ' sur ' + d.sur), h('div.ag-face', {}, jetonJoueur(d, '.grand'), h('div', {}, h('h1', {}, d.nom), h('span', {}, [pluriel(b.reussies, 'réussite'), b.demasque ? pluriel(b.demasque, 'flagrant') + (b.demasque > 1 ? ' délits' : ' délit') : 'jamais de flagrant délit'].join(', '))), h('strong', {}, d.total, h('small', {}, Math.abs(d.total) > 1 ? ' points' : ' point'))),
      d.lignes.length ? h('ul', {}, d.lignes.map(function (l) { return h('li.' + l.etat, {}, h('span', {}, l.icone), h('span', {}, l.vu, l.par ? h('small', {}, ' Percée par ' + l.par) : null), h('b', {}, l.etat === 'demasque' ? '' : Agents.signe(l.pts))); })) : h('p', {}, 'Aucune mission accomplie. Ou alors c’était vraiment très discret.'),
      h('p.ag-reste', {}, d.autres ? 'Et ' + (d.autres > 1 ? d.autres + ' autres missions' : 'une autre mission') + ' : ' + Agents.signe(d.autresPts) + '. ' : '', b.justes || b.faux ? 'Dénonciations : ' + pluriel(b.justes, 'juste') + ', ' + pluriel(b.faux, 'fausse') + '. ' : '', d.reste ? 'En dehors des missions : ' + Agents.signe(d.reste) + '.' : ''));
  }
  function podium(s) {
    return h('div.podium.ag-podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), jetonJoueur(c), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('b', {}, Agents.points(c.pos))); })),
      s.prix && s.prix.length ? h('ul.ag-titres', {}, s.prix.map(function (p) { return h('li', {}, h('span', {}, p.icone), h('span', {}, h('b', {}, p.nom + ' : ' + p.noms.join(' et ')), h('small', {}, p.texte))); })) : null);
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, cle = null, titre = h('b', {}, 'Agents dormants'), tmps = sablier(), corps = h('div.ag-corps'), pied = h('div.ag-bas');
    var el = h('main.ag-tel', {}, h('header.barre', {}, titre, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), tmps, corps, pied);
    function suite(texte) { var j = qui(S, moi.id); return j.pret ? h('p.attente', {}, 'On attend les autres.') : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (S.hote === moi.id && !live.teles && !Son.actif) Son.ouvrir(true); agir({ type: 'pret' }); } }, texte); }
    function menu() {
      var hote = S.hote === moi.id, enJeu = ['attente', 'fin'].indexOf(S.phase) < 0; outils.feuille('La partie', h('div', {}, Agents.regles(null), hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && enJeu ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, S.phase === 'briefing' ? 'Annuler le départ' : 'Aller au podium') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    function contenu() {
      if (S.pause) return h('h1.centre', {}, 'Pause');
      if (S.phase === 'briefing') return [h('h1.centre', {}, 'Bienvenue, agent'), etapes(), h('div.ag-essai', {}, h('p.centre', {}, h('b', {}, 'Essaie : '), 'garde le doigt sur la carte.'), Agents.secret('bravo, personne d’autre n’a rien vu', 'Tes missions se lisent toujours comme ça. Ton dossier 🕶️ sera à l’accueil, et dans le menu de chaque jeu.'))];
      if (S.phase === 'rideau') return [h('div.ag-dessin', { svg: D.loupe() }), h('h1.centre', {}, 'Les masques tombent')];
      if (S.phase === 'temoins') return S.moi.questions.length ? [h('h1.centre', {}, 'Un dernier témoignage'), S.moi.questions.map(function (q) { function r(v) { return function () { return agir({ type: 'jeu', v: { cle: q.cle, rep: v } }); }; } return h('section.ag-carte.ag-question', {}, h('p', {}, 'Un agent dit avoir réussi ceci, il y a ' + q.il + ' min :'), h('p.ag-citation', {}, Agents.maj(q.vu) + '.'), h('div.ag-paire', {}, Agents.bouton('Oui', r('oui'), 'secondaire.oui'), Agents.bouton('Non', r('non'), 'secondaire.non')), Agents.bouton('Je ne sais plus', r('sais'), 'lien')); })] : [h('div.ag-dessin', { svg: D.loupe() }), h('h1.centre', {}, 'Derniers témoignages'), h('p.centre', {}, 'Quelqu’un répond encore à une question.')];
      if (S.phase === 'litige') { var v = S.moi.vote; return [litige(S), S.moi.jure ? [h('h2.centre', {}, 'Tu y crois ?'), h('div.ag-paire', {}, [[true, 'Oui, j’y crois', 'oui'], [false, 'Pipeau', 'non']].map(function (x) { return h('button.secondaire.' + x[2], { type: 'button', 'aria-pressed': String(v === x[0]), onclick: function () { agir({ type: 'jeu', v: { croit: x[0] } }); } }, x[1]); }))] : h('p.attente', {}, S.moi.enCause ? 'La table décide. Défends-toi à voix haute !' : 'La table décide.')]; }
      if (S.phase === 'verdict') return litige(S); if (S.phase === 'dossier') return dossier(S);
      return [podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Recruter à nouveau') : null, h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')];
    }
    return { el: el, fin: function () { outils.fermer(); document.body.removeAttribute('data-etat'); }, maj: function (s, l) {
      S = s; if (l) live = l; if (!s.moi) return; tmps.style.visibility = s.reste === null || s.phase === 'fin' ? 'hidden' : '';
      var k = [s.phase, s.cle, s.pause, s.phase === 'temoins' ? s.moi.questions.length : '', s.phase === 'litige' ? s.moi.vote : '', s.phase === 'fin' ? s.hote : ''].join('|'); if (k !== cle) { if (!cle || cle.split('|')[1] !== String(s.cle)) window.scrollTo(0, 0); cle = k; remplir(corps, contenu()); Agents.propre(corps); }
      remplir(pied, s.pause ? null : s.phase === 'briefing' ? suite('J’ai compris') : s.phase === 'rideau' ? null : s.phase === 'verdict' || s.phase === 'dossier' ? suite('Suite') : null);
      document.body.setAttribute('data-etat', !s.pause && (s.phase === 'litige' && s.moi.jure && s.moi.vote === null || s.phase === 'temoins' && s.moi.questions.length) ? 'joue' : 'regarde');
    } };
  }

  // ---------- télé ----------
  function tele() {
    var S = null, cle = null, dit = h('p.dit'), tmps = sablier(), zone = h('div.ag-scene'), el = h('div.tv.ag-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), dit, tmps), zone);
    function scene() {
      if (S.phase === 'briefing') return h('div.ag-briefing', {}, h('h1', {}, 'Agents dormants'), h('p', {}, 'Un jeu caché sous toute la soirée. Il continue pendant tous les autres.'), etapes());
      if (S.phase === 'rideau') return h('div.ag-rideau', {}, h('div.ag-dessin', { svg: D.loupe() }), h('h1', {}, 'Les masques tombent'), h('div.ag-ligne', {}, S.joueurs.map(function (j) { return jetonJoueur(j, '.grand'); })));
      if (S.phase === 'temoins') return h('div.ag-rideau', {}, h('div.ag-dessin', { svg: D.loupe() }), h('h1', {}, 'Derniers témoignages'), h('p', {}, S.temoinsRestants > 1 ? S.temoinsRestants + ' questions attendent une réponse sur vos téléphones.' : 'Une question attend une réponse sur vos téléphones.'));
      if (S.phase === 'litige') return [litige(S), h('p.ag-votes', {}, 'Vous y croyez ? ' + S.litige.votes + ' vote' + (S.litige.votes > 1 ? 's' : '') + ' sur ' + S.litige.jures)];
      if (S.phase === 'verdict') return litige(S); if (S.phase === 'dossier') return dossier(S); return S.phase === 'fin' ? podium(S) : null;
    }
    return { el: el, fin: function () {}, maj: function (s) { S = s; tmps.style.visibility = s.reste === null || s.phase === 'fin' ? 'hidden' : ''; dit.textContent = s.pause ? 'Pause' : ['briefing', 'rideau', 'fin'].indexOf(s.phase) >= 0 ? '' : s.parole || ''; el.classList.toggle('ag-fini', s.phase === 'fin'); var k = [s.phase, s.cle, s.phase === 'litige' ? s.litige.votes : '', s.phase === 'temoins' ? s.temoinsRestants : ''].join('|'); if (k !== cle) { cle = k; remplir(zone, scene()); Agents.propre(zone); } } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, O = s.options; if (s.heures === undefined) return null;
    return h('div', {}, etapes(), s.dejaEnMission ? h('p.ag-alerte', {}, 'Des agents sont déjà en mission. Rejoins-les depuis le dossier secret 🕶️, à l’accueil.') : null,
      hote ? [h('label', {}, 'Durée des missions'), rang(HEURES, s.heures, regler('heures')), h('p.note', {}, s.heures ? 'Les ' + (s.heures === 1 ? 'dix' : 'vingt') + ' dernières minutes comptent double. Tu peux révéler avant.' : 'Tu lanceras la révélation quand tu veux, depuis ton dossier secret.'),
        h('label', {}, 'Ton des missions'), rang([{ v: 0, t: 'Tranquille' }, { v: 1, t: 'Soirée' }, { v: 2, t: '+18' }], O.ambiance, regler('ambiance')), h('p.note', {}, 'Chacun garde la limite de son profil : personne n’est visé au-delà.'),
        h('label', {}, 'Des missions avec des verres ?'), rang([{ v: false, t: 'Non' }, { v: true, t: '🍺 Quelques-unes' }], O.alcool, regler('alcool')), h('p.note', {}, O.alcool ? 'Elles visent seulement les adultes qui boivent. L’abus d’alcool est dangereux pour la santé.' : 'Aucune mission ne parle d’alcool.')]
        : h('p.note', {}, s.heures ? 'Les missions dureront ' + (s.heures === 1 ? 'une heure' : s.heures + ' heures') + '.' : 'Les missions dureront toute la soirée.'));
  }
  return { icone: '🕶️', affiche: D.affiche, depart: 'Lancer les missions', sobre: true, sansDuree: true, sansIA: true, signature: function (s) { return [s.heures, s.dejaEnMission]; }, etiquette: function (j, s) { return j.bot ? 'ne jouera pas : une mission se fait en vrai' : j.id === s.hote ? 'hôte' : 'futur agent'; }, attente: attente, telephone: telephone, tele: tele };
})();
