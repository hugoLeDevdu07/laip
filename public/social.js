// Mode social : on regarde la télé, le téléphone n'est qu'une manette. Mode immersif : tout est aussi sur le téléphone.
// L'hôte choisit (options.ecran), pour tous les jeux. Le mode social demande une télé qui montre cette partie : si elle s'éteint,
// chaque téléphone redevient complet tout seul, même en plein mini-jeu. Mode d'emploi pour un jeu : docs/DEVELOPPEMENT.md, « Social et immersif ».
var Social = (function () {
  var S = { ici: false, change: function () {} }, attente = null, connu = false;
  // n : combien de télés montrent la partie. Une télé qui se reconnecte met deux secondes : on attend un peu avant de tout ramener sur le téléphone.
  S.suivre = function (n) {
    if (n > 0) { clearTimeout(attente); attente = null; S.ici = connu = true; return; }
    if (!connu) { connu = true; S.ici = false; return; }
    if (S.ici && !attente) attente = setTimeout(function () { attente = null; S.ici = false; S.change(); }, 3500);
  };
  // Un jeu peut rester immersif : chacun a sa propre cabine dans L'ascenseur, et un jeu créé doit dire qu'il sait faire.
  S.permis = function (s) { return s.cree ? !!s.cree.social : s.jeu !== 'ascenseur' && ['traque', 'tresor', 'lave', 'minuscules', 'vivante'].indexOf(s.jeu) < 0; };
  S.actif = function (s) { return !!s && S.ici && S.permis(s) && (s.options || {}).ecran === 'social'; };
  // Le mini-jeu en cours garde le mode de son départ ; sans télé, sa manette montre tout.
  S.manette = function (s) { return !!s.defi && !!s.defi.social && S.ici; };
  // Une manette vide, pour les jeux où l'on se déplace : mon pion en grand, pour me retrouver sur la télé, et comment bouger.
  // Elle est toujours dans la page ; seul le mode social la montre (social.css). dire(texte) change la ligne du bas.
  S.pave = function (moi, geste) {
    var mot = h('p', {}, geste), el = h('div.sc-pave', { 'aria-hidden': 'true' }, h('div.sc-croix', {}, ['▲', '▶', '▼', '◀'].map(function (x) { return h('i', {}, x); }), h('span.pion', { style: '--c:' + moi.couleur }, moi.emoji)), mot);
    return { el: el, dire: function (t) { if (mot.vu !== t) { mot.vu = t; mot.textContent = t; } } };
  };
  // Dompteur : un levier relié à la télé par un câble. Au micro, c'est la voix qui le lève ; au doigt, on le tire.
  S.levier = function (tirer) {
    var ecran = h('div.lv-ecran', {}, h('i'), h('b', {}, '')), manche = h('div.lv-manche', {}, h('i'), h('span', {}, '')), rail = h('div.lv-rail', { role: 'slider', 'aria-label': 'Levier' }, h('small', {}, 'Monte'), manche, h('small', {}, 'Descend')), titre = h('p.lv-titre', {}, '');
    rail.addEventListener('pointerdown', function (e) { rail.setPointerCapture(e.pointerId); tirer(e); }); rail.addEventListener('pointermove', function (e) { if (e.buttons) tirer(e); });
    return { el: h('div.levier', { 'aria-hidden': 'true' }, h('div.lv-tele', {}, ecran, h('div.lv-pied')), h('div.lv-cable', {}, h('i')), titre, rail),
      mode: function (micro) { manche.lastChild.textContent = micro ? '🎙️' : '✊'; titre.textContent = micro ? 'Ta voix te fait monter sur la télé' : 'Ton levier te fait monter sur la télé'; rail.classList.toggle('voix', micro); },
      poser: function (v, ok) { manche.style.bottom = v * 100 + '%'; ecran.firstChild.style.bottom = v * 100 + '%'; ecran.lastChild.textContent = ok ? '✓' : ''; rail.parentNode.classList.toggle('ok', ok); } };
  };
  S.leve = function (texte, sous) { return h('div.sc-leve', {}, h('span', {}, '📺'), h('h2', {}, texte || 'Regarde la télé'), sous ? h('p', {}, sous) : null); };

  // Les six zones, dessinées pareil sur la télé et sur le téléphone : même place, même couleur, même signe.
  S.ZONES = [['#ff6a4d', '■'], ['#ffc94a', '★'], ['#4fe08a', '▲'], ['#8ec5ff', '●'], ['#d9a6ff', '◆'], ['#f6efdc', '✚']];
  S.zones = function (balise, toucher) {
    var cases = S.ZONES.map(function (z, i) { return h(balise + '.sc-zone', { style: '--z:' + z[0], 'aria-label': 'Touche ' + (i + 1), type: balise === 'button' ? 'button' : null }, h('small', {}, z[1]), h('b', {}, '')); });
    if (toucher) cases.forEach(function (c, i) { c.addEventListener('pointerdown', function (e) { e.preventDefault(); toucher(i, c); }); });
    return { el: h('div.sc-zones', {}, cases), cases: cases,
      // x : null, 'feu' (allumée) ou un signe à montrer
      poser: function (i, x) { var c = cases[i]; if (c.vu === x) return; c.vu = x; c.classList.toggle('feu', x === 'feu'); c.classList.toggle('plein-signe', !!x && x !== 'feu'); c.lastChild.textContent = x && x !== 'feu' ? x : ''; },
      eclat: function (i, bien) { var c = cases[i]; c.classList.remove('bien', 'mal'); void c.offsetWidth; c.classList.add(bien ? 'bien' : 'mal'); } };
  };
  var SIGNES = { oeil: '👁️', flamme: '🔥', crane: '💀', tourne: '💀' };
  // Ce que montrent les six zones à l'instant t (en secondes), pour Zone rouge, puis pour les yeux.
  S.montrerCible = function (Z, T, t) { var x = null; T.forEach(function (o) { if (t >= o.t && t < o.fin) x = o; }); for (var i = 0; i < 6; i++) Z.poser(i, x && x.z === i ? x.piege ? '💀' : 'feu' : null); };
  S.montrerYeux = function (Z, G, t, pris) { var v = {}; G.forEach(function (o, i) { if (t >= o.t && t < o.t + o.vie && !(pris && pris[i])) v[o.z] = SIGNES[Attention.visage(o, t)]; }); for (var i = 0; i < 6; i++) Z.poser(i, v[i] || null); };

  // Le réglage, dans la salle d'attente et dans le menu de la partie.
  S.reglage = function (s, rang, regler, tv) {
    if (!S.permis(s)) return h('div', {}, h('h2', {}, 'Télé et téléphones'), h('p.note', {}, s.cree ? 'Ce jeu créé ici se joue sur le téléphone, avec ou sans télé.'  : s.jeu === 'vivante' ? 'Vos téléphones sont la table de jeu, avec ou sans télé. Allumée, elle montre toute la table vue de dessus, et où poser le prochain.' : s.jeu !== 'ascenseur' ? 'Garde la télé allumée : elle montre la maquette de la pièce, et l’image qui sert de repère aux iPhone.' : 'Chacun a sa propre cabine : ce jeu se joue sur le téléphone, avec ou sans télé.'));
    var social = s.options.ecran === 'social';
    return h('div', {}, h('h2', {}, 'Télé et téléphones'), rang([{ v: 'social', t: '📺 Social' }, { v: 'immersif', t: '📱 Immersif' }], s.options.ecran, regler),
      h('p.note', {}, social ? 'On regarde tous la télé. Le téléphone sert de manette, et garde les secrets.' : 'Tout est aussi sur le téléphone. La télé montre la partie à ceux qui regardent.'),
      social && !S.ici ? h('p.sc-sans', {}, '⚠️ Aucune télé branchée : tant qu’il n’y en a pas, tout s’affiche sur les téléphones. Sur la télé ou un ordinateur, ouvre ', h('b', {}, tv || location.origin.replace(/^https?:\/\//, '') + '/tv'), '.') : null);
  };
  S.resume = function (s) { return !S.permis(s) ? '' : S.actif(s) ? 'Mode social : on regarde la télé. ' : s.options.ecran === 'social' ? 'Mode social dès qu’une télé est branchée. ' : 'Mode immersif : tout est sur ton téléphone. '; };

  // Télé : un score par joueur, sur une ligne, pour laisser la place au jeu.
  S.scores = function (joueurs, dire) {
    var E = {}, el = h('div.sc-scores', {}, joueurs.map(function (j) { var v = h('b', {}, '0'); E[j.id] = h('span', { style: '--c:' + j.couleur }, jetonJoueur(j), h('small', {}, j.nom), v); E[j.id].v = v; return E[j.id]; }));
    return { el: el, direct: function (id, v) { if (E[id]) E[id].v.textContent = dire(v); }, maj: function (s) { s.joueurs.forEach(function (j) { if (E[j.id]) E[j.id].classList.toggle('fini', j.repondu); }); } };
  };
  // Télé : une horloge à la seconde du PC, qui s'arrête pendant la pause et reprend au bon endroit si la télé recharge la page.
  function horloge(s, el, f) {
    var debut = Pause.performance.now() - (s.defi.ecoule || 0), pose = false;
    (function pas() { if (document.documentElement.contains(el)) pose = true; else if (pose) return; f((Pause.performance.now() - debut) / 1000); requestAnimationFrame(pas); })();
  }
  function parmi(s) { return s.joueurs.filter(function (j) { return s.defi.participants.indexOf(j.id) >= 0; }); }
  function lettre(i) { return h('b.lettre', {}, 'ABCDEFGHIJKL'.charAt(i)); }
  var FEINTES = ['Pas encore', 'Presque', 'Raté, c’est jaune'];
  function points(v) { return String(v[1]).replace('-', '−'); }

  // Ce que la télé montre à la place de sa scène habituelle, quand elle est le seul écran à regarder.
  S.vivants = {
    culture: function (s) { var p = s.defi.public; return { el: h('div', {}, h('p.categorie', {}, p.categorie, p.ia ? ' · question inédite' : ''), h('h1.question', {}, p.question), h('div.choix.sc-quatre', {}, p.choix.map(function (x, i) { return h('div.option.q' + i, {}, lettre(i), h('span', {}, x)); }))) }; },
    prefere: function (s) { var p = s.defi.public; return { el: h('div', {}, h('h1.question', {}, 'Tu préfères…'), h('div.choix.deux', {}, [p.a, p.b].map(function (x, i) { return h('div.option.q' + (i + 1), {}, lettre(i), h('span', {}, x)); }))) }; },
    reflexe: function (s) {
      var F = s.defi.public.feu, feu = h('div.sc-feu', {}, 'Attendez le vert');
      horloge(s, feu, function (t) {
        var ms = t * 1000, c = '', x = 'Attendez le vert'; F.feintes.forEach(function (f, i) { if (ms >= f && ms < f + 420) { c = ' feinte' + i % 3; x = FEINTES[i % 3]; } }); if (ms >= F.vert) { c = ' vert'; x = 'MAINTENANT'; }
        if (feu.vu !== c) { feu.vu = c; feu.className = 'sc-feu' + c; feu.textContent = x; }
      }); return { el: feu };
    },
    memoire: function (s) {
      var suite = s.defi.public.suite, info = h('h1', {}, 'Regardez bien…'), T = [0, 1, 2, 3].map(function (i) { return h('div.touche.t' + i); }), el = h('div', {}, info, h('div.echo', {}, T)), sc = S.scores(parmi(s), function (v) { return Math.round(v[0] * suite.length) + ' / ' + suite.length; });
      el.appendChild(sc.el); horloge(s, el, function (t) {
        var ms = t * 1000 - 900, k = Math.floor(ms / 620), a = ms >= 0 && k < suite.length && ms - k * 620 < 380 ? suite[k] : -1; T.forEach(function (e, i) { e.classList.toggle('allumee', i === a); }); if (k >= suite.length) info.textContent = 'À vous : ' + suite.length + ' couleurs';
      }); return { el: el, direct: sc.direct, maj: sc.maj };
    },
    cible: function (s) {
      var Z = S.zones('div'), T = Attention.allumages(s.defi.public.graine, s.defi.public.secondes, s.defi.public.palier), sc = S.scores(parmi(s), points), el = h('div', {}, Z.el, sc.el);
      horloge(s, el, function (t) { S.montrerCible(Z, T, t); }); return { el: el, direct: sc.direct, maj: sc.maj };
    },
    yeux: function (s) {
      var Z = S.zones('div'), G = Attention.guet(s.defi.public.graine, s.defi.public.secondes, s.defi.public.palier), sc = S.scores(parmi(s), function (v) { return (v[2] ? '💀 ' : '') + points(v); }), el = h('div', {}, Z.el, sc.el);
      horloge(s, el, function (t) { S.montrerYeux(Z, G, t); }); return { el: el, direct: sc.direct, maj: sc.maj };
    },
    boss: function (s, live, base) {
      var Z = S.zones('div'), G = Attention.guet(s.defi.public.graine, s.defi.public.secondes, s.defi.public.palier), v = base(s, live), el = h('div.sc-boss', {}, v.el, Z.el);
      horloge(s, el, function (t) { S.montrerYeux(Z, G, t); }); return { el: el, maj: v.maj };
    },
    ordres: function (s) {
      var A = Attention, O = A.ordres(s.defi.public.graine, s.defi.public.palier), tete = h('p.categorie', {}, ''), mot = h('h1.ordre-bete', {}, 'Écoutez bien…'), jauge = h('i'), sc = S.scores(parmi(s), points), el = h('div.sc-ordres', {}, tete, mot, h('div.vie', {}, jauge), sc.el), k = -1;
      horloge(s, el, function (t) {
        var i = -1; O.forEach(function (o, x) { if (t >= o.t) i = x; }); if (i < 0) return; var o = O[i];
        if (i !== k) { k = i; tete.textContent = o.quoi === 'muet' ? '…' : 'La Bête dit :'; mot.textContent = o.quoi === 'rien' ? 'Ne touche à rien' : (o.quoi === 'sauf' ? 'Tout sauf ' : '') + A.COULEURS[o.couleur][0].toLowerCase(); mot.style.color = o.quoi === 'rien' ? '' : A.COULEURS[o.encre][1]; }
        var r = Math.max(0, 1 - (t - o.t) / o.duree); jauge.style.transform = 'scaleX(' + r + ')'; mot.style.opacity = r ? 1 : 0.25;
      }); return { el: el, direct: sc.direct, maj: sc.maj };
    },
    dessin: function (s, live, base) {
      var v = base(s, live); if (s.defi.public.etape === 'vote') [].forEach.call(v.el.querySelectorAll('.tableau'), function (t, i) { t.insertBefore(lettre(i), t.firstChild); }); return v;
    },
  };
  return S;
})();
