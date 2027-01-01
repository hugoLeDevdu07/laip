// Criaturas, côté écrans : le téléphone où l'on crie, et la télé. L'arène en 3D est dans criaturas-dessin.js, l'écoute et le ruban dans criaturas-cri.js, les bruits dans criaturas-sons.js.
var Modules = window.Modules || {};
Modules.criaturas = (function () {
  var D = CriaturasDessin, V = CriaturasVoix, G = CriaturasGenes, Q = CriaturasCri, Z = CriaturasSons, borne = V.borne;
  var MOTS = { grave: 'Grave', aigu: 'Aigu', long: 'Long', saccade: 'Saccadé', rauque: 'Râpeux', souffle: 'Soufflé', fort: 'Fort', vague: 'Tremblé', court: 'Court', moyen: 'Moyen' };
  function jouer(v) { return agir({ type: 'jeu', v: v }); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function nomDe(s, id) { var j = joueurDe(s, id); return j ? j.nom : 'Quelqu’un'; }
  function beteDe(s, id) { var j = joueurDe(s, id); return j && j.monstre ? j.monstre.nom : '?'; }
  function reste() { return (Temps.pause ? Temps.reste : Math.max(0, Temps.fin - Date.now())) / 1000; }
  function depuis() { return Math.max(0, Temps.total / 1000 - reste()); }
  function kg(x) { return Math.round(x) + '\u00a0kg'; }
  function virgule(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
  function signe(x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + virgule(Math.abs(x)); }
  function fois(x) { return '×' + virgule(x); }
  function liste(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1]; }
  function soirees(n) { return n > 1 ? n + ' soirées' : n ? 'une soirée' : 'tout neuf'; }
  // Ces moments écoutent les voix : la bande son se tait.
  function muet(s) { return ['atelier', 'parade', 'face', 'cri'].indexOf(s.phase) >= 0; }
  function decoder(code) { if (!code) return null; if (decoder.k !== code) { decoder.k = code; decoder.c = V.decoder(code); } return decoder.c; }
  // La parade : qui sort de la boue en ce moment, et depuis quand.
  function enParade(s, t) { var P = s.parade, i = P ? Math.floor(t / P.pas) : 0; return { i: i, t: P ? t - i * P.pas : 0, n: P && P.ordre[i] || null, r: P && D.NEE + 1.5 > P.pas ? (P.pas - 0.9) / D.NEE : 1 }; }
  // La voix présente chacun par son nom, s'il y en a peu : à dix, les cris suffisent.
  function Presentateur() { var dit = ''; return function (s, t) { var q, k, j; if (!s.options.voix || s.pause || s.phase !== 'parade' || s.parade.pas < 3) return; q = enParade(s, t); k = s.cle + '/' + q.i; if (!q.n || dit === k || q.t < D.NEE * q.r - 0.35) return; dit = k; j = joueurDe(s, q.n.id); if (j && j.monstre) Voix.dire(j.monstre.nom + (q.n.retour ? ' est de retour.' : ' !')); }; }
  // Deux notes qui s'arrondissent pareil se montrent à la virgule : c'est elle qui a décidé.
  function noteDe(r, autre) { return autre && r.note === autre.note && r.note ? virgule(r.juste) : String(r.note); }

  // ---------- morceaux communs ----------
  // « de Karim », mais « d'Ana ».
  function de(nom) { return (/^[aeiouàâäéèêëîïôöûüœæ]/i.test(nom) ? 'd’' : 'de ') + nom; }
  function pastilles(n) { return h('ul.cri-legende', {}, (n.legende || []).map(function (x) { return h('li', {}, Q.picto(x[0]), h('b', {}, MOTS[x[0]] || ''), h('span', {}, x[1])); })); }
  function barres(r, forme) { return h('ul.cri-barres', {}, [['Mélodie', r.melodie], ['Rythme', r.rythme], ['Grain', r.matiere]].concat(typeof r.ton === 'number' ? [[MOTS[forme] || 'Voix', r.ton]] : []).map(function (x) { return h('li', {}, h('span', {}, x[0]), h('i', {}, h('i', { style: 'width:' + x[1] + '%' }))); })); }
  // Le cri que tout le monde va refaire : à qui il est, comment on le déforme, et ce que ça vaut.
  function aQui(s) { var A = s.assaut; return A.finale ? 'moitié ' + beteDe(s, A.meneurs[0]) + ', moitié ' + beteDe(s, A.meneurs[1]) : 'le cri ' + de(beteDe(s, A.meneurs[0])); }
  function mise(s) { var A = s.assaut, F = V.FORMES[A.forme]; return h('div.cri-mise', {}, h('span.cri-ico', {}, A.finale ? '💥' : F.icone), h('b', {}, A.finale ? 'Dernier assaut' : F.nom), A.fois > 1 ? h('em', {}, fois(A.fois)) : null); }
  function regles() {
    return h('div.cri-regles', {}, h('p', {}, h('b', {}, 'Ton bruit fait ton monstre.'), ' Chaque bruit a son corps, et aucun ne vaut mieux qu’un autre : tous pèsent cent kilos au départ.'), Q.Liens(),
      h('p', {}, h('b', {}, 'Tout le monde se bat en même temps.'), ' À chaque assaut, choisis ta proie. Un monstre pousse son cri, et vous le refaites tous ensemble, le téléphone devant la bouche.'),
      h('p', {}, h('b', {}, 'La Grande Oreille mesure la ressemblance'), ' : la mélodie, le rythme et le grain, jamais ta voix. Grave ou aiguë, c’est pareil. Entre toi et ta proie, puis entre toi et qui t’attaque, le plus ressemblant mord l’autre. Personne ne vote.'),
      h('p', {}, h('b', {}, 'Plus tu gagnes de loin, plus tu manges'), ', de 5 à 20 % du plus léger des deux. Certains cris sont déformés : plus durs, ils valent une fois et demie ou le double, dans les deux sens. Le dernier assaut vaut double, sur un cri moitié-moitié.'), h('p', {}, 'À la fin de la soirée, ton monstre garde un morceau de celui qu’il a le plus mangé. Il reviendra avec, mais il pèsera cent kilos, comme les autres.'));
  }
  function bestiaire(l) {
    return h('ul.cri-bestiaire', {}, l.map(function (m) { return h('li', {}, D.portrait(m.genes, m.couleur), h('div', {}, h('b', {}, m.nom), h('small', {}, G.FAMILLES[m.genes.famille].nom + ', ' + soirees(m.soirees) + (m.gagnes ? ', ' + m.gagnes + (m.gagnes > 1 ? ' combats gagnés' : ' combat gagné') : '')), m.mutations.length ? h('small', {}, 'Il garde ' + m.mutations[m.mutations.length - 1] + '.') : null)); }));
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    Son.plafonner(true); var moi = outils.moi, S = s0, sc = null, cle = null, vues = {}, plein = null, vivant = true, X = null, sansMicro = false, proie = null, pretDit = null, tourDit = '', secondes = 0, dire_ = Presentateur(), arriveeA = 0, vif = {}, crie = -1, boite = null;
    var titre = h('b'), poids = h('small'), zone = h('div.cri-zone'), corps = h('div.cri-corps'), jeton = jetonJoueur(moi);
    var el = h('main.cri-tel', { style: '--c:' + moi.couleur }, h('div.cri-tete', {}, jeton, h('div.cri-moi', {}, titre, poids), Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), zone, corps);

    // ----- où en est-on ? -----
    function moiJ() { return joueurDe(S, moi.id) || moi; }
    function couleur() { return moiJ().couleur || moi.couleur; }
    function jePret() { return pretDit === S.cle || !!moiJ().pret; }
    function social() { return Social.actif(S); }
    function sonore() { return Son.actif && !(live && live.teles); }
    function sourd() { return !Micro.analyse || Micro.perdu; }
    function auMicro() { return !sansMicro && Micro.possible() && !sourd(); }
    function monTour() { var A = S.assaut; return S.phase === 'atelier' ? !moiJ().monstre : S.phase === 'cri' && !!A && A.proies[moi.id] !== undefined && A.envoyes.indexOf(String(moi.id)) < 0; }

    // ----- crier -----
    var E = Q.Ecoute({
      micro: auMicro, long: function () { return S.phase === 'cri' ? V.LONGUEST : V.LONG; }, modele: function () { return S.phase === 'cri' ? decoder(S.assaut.modele) : null; }, doigt: function (hz, v) { if (sonore() || v === 0) Z.doigt(hz, v); },
      flux: function (n, d) { if (!monTour()) return; if (S.phase === 'cri') jouer({ a: 'flux', n: n, d: d }); else if (sc) sc.recevoir({ type: 'trame', k: scene_(S).cle, id: moi.id, n: n, d: d }); }, vide: function () { Effets.vibrer('rate'); if (X && X.dire) X.dire(sourd() && !sansMicro ? 'Le micro s’est fermé : touche-le pour le rouvrir.' : sansMicro ? 'Glisse le doigt pour faire monter la voix.' : 'Je n’ai rien entendu. Plus fort !', 'mal'); if (sourd() && !sansMicro) { cle = ''; peindre(); } },
      // Le bruit de la pièce s'apprend quand personne ne crie exprès, et juste avant qu'un monstre donne le modèle.
      calme: function () { return !S.pause && (['atelier', 'choix', 'bilan', 'mutation'].indexOf(S.phase) >= 0 || S.phase === 'face' && depuis() < D.FACE - 0.25); },
      fini: function (c, auDoigt) { vif = Q.allumer(c); if (X && X.fini) X.fini(c, auDoigt); }
    });
    // Le pavé où l'on crie. mode : 'naitre' ou 'cri'.
    function crieur(mode, o) {
      var duel = mode === 'cri', bouille = Q.Bouille(), liens = duel ? null : Q.Liens('.cri-serre'), ruban = duel ? Q.Ruban() : null, dit = h('b.cri-dit', { role: 'status' }), pad = h('div.cri-pad', {}, bouille, dit), pose = null, change = 0, regard = [0, 0], g = moiJ().monstre, parle = '', envoye = null, lettre = null, parti = 0;
      if (sansMicro || !Micro.possible()) pad.classList.add('cri-doigt'), pad.appendChild(h('span.cri-axe.cri-h', { 'aria-hidden': 'true' }, 'aigu')), pad.appendChild(h('span.cri-axe.cri-b', { 'aria-hidden': 'true' }, 'grave')), !duel && pad.appendChild(h('span.cri-axe.cri-d', { 'aria-hidden': 'true' }, 'soufflé'));
      function ou(e) { var r = pad.getBoundingClientRect(); return [borne(1 - (e.clientY - r.top - 14) / (r.height - 28), 0, 1), borne((e.clientX - r.left) / r.width, 0, 1)]; }
      // Le Wi-Fi peut perdre un cri : tant que le PC l'attend encore, il repart.
      function poster() { parti = performance.now(); jouer(lettre); }
      function consigne() { return envoye ? 'Envoyé !' : E.libre() ? 'Vas-y, crie. Le silence termine.' : E.actif() ? (auMicro() ? 'Lâche quand tu as fini' : 'Monte, descends, lâche') : auMicro() ? (duel ? 'Doigt posé, micro à la bouche, crie' : 'Garde le doigt posé et crie') : 'Dessine ton cri du doigt'; }
      Doigt.suivre(pad, { tenu: function () { return pose; }, pose: function (e) { if (S.pause || envoye || !monTour()) return; var p = ou(e); pose = e.pointerId; change = 0; Z.taire(); E.poser(p[0], p[1]); Effets.vibrer('touche'); }, bouge: function (e) { var p = ou(e); regard = [p[1] * 2 - 1, 1 - p[0] * 2]; E.bouger(p[0], p[1]); }, leve: function () { pose = null; E.lever(); } });
      pad.setAttribute('tabindex', '0'); pad.setAttribute('role', 'button'); pad.setAttribute('aria-label', 'Garde appuyé et crie'); pad.addEventListener('keydown', function (e) { if (e.key !== ' ' || e.repeat) return; e.preventDefault(); if (!envoye && monTour()) { change = 0; E.poser(0.5, 0); } }); pad.addEventListener('keyup', function (e) { if (e.key === ' ') { e.preventDefault(); E.lever(); } });
      var x = { el: h('div.cri-crieur' + (duel ? '.cri-duel' : ''), {}, o.titre ? h('h1', {}, o.titre) : null, o.sous || null, ruban, pad, liens),
        dire: function (t, ton) { parle = t; change = performance.now() + 2200; dit.className = 'cri-dit' + (ton ? ' cri-' + ton : ''); dit.textContent = t; },
        fini: function (c, auDoigt) { Effets.vibrer('bien'); envoye = c; dit.textContent = 'Envoyé !'; dit.className = 'cri-dit cri-bien'; lettre = { a: 'cri', c: V.coder(c), doigt: !!auDoigt, t: Math.max(0, Math.round((c.debut || 0) - arriveeA) / 1000) }; poster(); },
        vivre: function () {
          if (lettre && !S.pause && monTour() && performance.now() - parti > 2000) poster();
          var c = envoye || E.cri(), t = consigne(), f = E.force(), a; if (E.actif() && c) { a = performance.now(); if (a - (x.a || 0) > 70) { x.a = a; vif = Q.allumer(c); } } if (performance.now() > change && t !== parle) { parle = t; dit.textContent = t; dit.className = 'cri-dit' + (envoye ? ' cri-bien' : ''); } pad.classList.toggle('cri-ecoute', E.actif());
          bouille.peindre({ corps: duel && g ? Q.corpsDeGenes(g.genes) : Q.corpsDe(vif), couleur: couleur(), voix: E.actif() ? f : 0, ton: c && c.n ? borne((c.p[c.n - 1] - 24) / 20, -1, 1) : 0, regard: regard }); if (liens) liens.peindre(vif); if (ruban) ruban.peindre({ modele: decoder(S.assaut ? S.assaut.modele : null) || ruban.der, essai: c, couleur: couleur(), tete: E.actif() ? E.depuis() : null }); if (ruban && S.assaut && S.assaut.modele) ruban.der = decoder(S.assaut.modele);
        } }; return x;
    }

    // ----- le micro -----
    // Safari n'ouvre une demande d'accord que sur un vrai clic, pas dès que le doigt se pose.
    function cliquer(e, f) { e.addEventListener('click', function (y) { y.stopPropagation(); f(e); }); return e; }
    function micro(b) { b.disabled = true; b.textContent = 'Réponds « Autoriser »'; if (!Son.actif && !(live && live.teles) && S.hote === moi.id) Son.ouvrir(true); Micro.demander().then(revoir, function (e) { if (!e || e.name === 'NotAllowedError' || e.name === 'NotFoundError') { sansMicro = true; dire('Pas de micro : tu dessineras ton cri du doigt.'); } else dire('Le micro est pris par une autre application. Réessaie dans un instant.', 5000); revoir(); }); }
    function revoir() { cle = ''; peindre(); }
    function boutonMicro() { return h('div.cri-micro', {}, cliquer(h('button.principal', { type: 'button' }, '🎙️ Autoriser le micro'), micro), h('p.note', {}, 'Le son reste sur ton téléphone. Seul le dessin de ton cri part vers le PC.'), cliquer(h('button.lien', { type: 'button' }, 'Je préfère dessiner mon cri du doigt'), function () { sansMicro = true; revoir(); })); }
    function fautMicro() { return !sansMicro && Micro.possible() && sourd(); }
    function etatMicro() { return [sansMicro, fautMicro()].join(); }

    // ----- les écrans -----
    function simple(t, sous, plus) { return { el: h('div.cri-carte', {}, t ? h('h1', {}, t) : null, sous ? h('p.cri-sous', {}, sous) : null, plus || null) }; }
    function pret(t) { return jePret() ? h('p.cri-pret', {}, h('b', {}, '✓ Prêt !'), attendus()) : cliquer(h('button.principal', { type: 'button' }, t), function (b) { b.disabled = true; pretDit = S.cle; if (!Son.actif && !(live && live.teles) && S.hote === moi.id) Son.ouvrir(true); agir({ type: 'pret' }); revoir(); }); }
    function attendus() { var l = S.joueurs.filter(function (j) { return !j.bot && j.connecte && !j.pret && j.id !== moi.id; }).map(function (j) { return j.nom; }); return l.length ? ' On attend ' + (l.length > 3 ? l.length + ' joueurs' : liste(l)) + '.' : ' C’est parti…'; }
    // Tout le monde naît en même temps : un bruit, un monstre, et on le garde ou on recommence.
    function atelier() {
      var l = S.moi ? S.moi.monstres : [], prevu = S.moi && S.moi.prevu, j = moiJ(), m = j.monstre, la = jePret(), vieux = l.filter(function (y) { return y.id === prevu; })[0], x;
      // Le bestiaire tient le haut de l'écran tant qu'on n'a rien crié ; ensuite, il se range derrière un bouton.
      var ouvert = l.length && !la && (!m || vieux || boite === S.cle), choix = ouvert ? h('div.cri-anciens', {}, [null].concat(l).map(function (y) { return h('button', { type: 'button', 'aria-pressed': String(y ? prevu === y.id : !prevu), onclick: function () { Effets.vibrer('touche'); vif = {}; boite = null; jouer({ a: 'prendre', m: y ? y.id : null }); } }, y ? D.portrait(y.genes, couleur()) : h('span.cri-neuf', {}, '+'), h('b', {}, y ? y.nom : 'Un nouveau'), h('small', {}, y ? soirees(y.soirees) : 'avec un nouveau bruit')); })) : null;
      el.classList.toggle('cri-boite', !!ouvert && !!m); if (vieux) x = { el: sorti(vieux) };
      else if (m) x = { el: h('div.cri-carte.cri-ne', {}, social() || !sc ? D.portrait(m.genes, couleur(), '.cri-grand') : null, h('h1', {}, m.nom), h('p.cri-sous', {}, majuscule(G.FAMILLES[m.genes.famille].dit) + '.'), S.moi.legende && !ouvert ? pastilles(S.moi) : null) };
      else if (fautMicro()) x = { el: boutonMicro() }; else x = crieur('naitre', { titre: l.length ? null : 'Fais un bruit ridicule !' });
      var autres = vieux || la || !m ? [] : [S.moi.essais > 0 ? h('button.secondaire', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; vif = {}; pretDit = null; jouer({ a: 'refaire' }); } }, 'Un autre bruit') : null, l.length && !ouvert ? h('button.secondaire', { type: 'button', onclick: function () { boite = S.cle; revoir(); } }, 'Mes anciens') : null].filter(Boolean);
      return { el: h('div.cri-atelier' + (choix ? '.cri-avec' : ''), {}, l.length && !la && !m ? h('h1', {}, 'Qui sort ce soir ?') : null, choix, x.el, m ? h('div.cri-deux' + (autres.length > 1 ? '.cri-trio' : ''), {}, pret(vieux ? 'Je sors ' + vieux.nom : 'C’est lui !'), autres) : null), vivre: x.vivre, fini: x.fini, dire: x.dire };
    }
    // Un ancien ressort de sa boîte : ce qu'il a gardé de ses soirées, et son cri à réécouter avant de devoir le refaire.
    function sorti(m) {
      return h('div.cri-carte.cri-sorti', {}, social() || !sc ? D.portrait(m.genes, couleur(), '.cri-grand') : null, h('h2', {}, m.nom), h('p.cri-sous', {}, (m.combats ? m.gagnes + (m.gagnes > 1 ? ' combats gagnés sur ' : ' combat gagné sur ') + m.combats + '. ' : '') + (m.mutations.length ? 'Il a pris ' + m.mutations[m.mutations.length - 1] + '.' : '')), h('button.secondaire', { type: 'button', onclick: function () { var c = V.decoder(m.cri); if (!c || Son.refuse()) return; Son.ouvrir(true); setTimeout(function () { Z.crier(m.genes, c, m.cri, { seul: true }); }, 30); } }, '🔊 Son cri'));
    }
    // La parade, sans télé : un portrait après l'autre, et leurs cris sur le téléphone qui a le son.
    function parade() {
      if (social()) { var j = moiJ(), m = j.monstre; return { el: h('div.cri-carte', {}, m ? [D.portrait(m.genes, j.couleur, '.cri-grand'), h('h1', {}, m.nom), h('p.cri-sous', {}, S.moi && S.moi.offert ? 'Tu n’as pas fait de bruit : en voici un au hasard. Regarde la télé.' : 'Il entre dans l’arène. Regarde la télé.')] : h('h1', {}, 'Les voilà !')) }; }
      var e = h('div.cri-carte'), vu = -1, dit = -1; return { el: e, vivre: function () { var q = enParade(S, depuis()), y = q.n && joueurDe(S, q.n.id), g = y && y.monstre, c; if (g && q.i !== vu) { vu = q.i; remplir(e, [D.portrait(g.genes, y.couleur, '.cri-grand'), h('h1', {}, g.nom), h('p.cri-sous', {}, (y.id === moi.id ? 'Le tien' : 'Le monstre ' + de(y.nom)) + (q.n.retour ? ', de retour.' : ' : ' + G.FAMILLES[g.genes.famille].dit + '.')), q.n.retour ? null : pastilles(q.n)]); } if (g && dit !== q.i && q.t > 0.5) { dit = q.i; c = V.decoder(q.n.cri); if (sonore() && c) Z.crier(g.genes, c, q.n.cri); } } };
    }
    function tableau(court) { var l = S.joueurs.filter(function (j) { return j.monstre; }).sort(function (a, b) { return b.pos - a.pos; }); if (court && l.length > 5) { var i = l.map(function (j) { return j.id; }).indexOf(moi.id); l = l.filter(function (j, k) { return k < 3 || Math.abs(k - i) < 2; }); } return h('ol.cri-tableau', {}, l.map(function (j) { var r = S.resultat && S.resultat.lignes[j.id]; return h('li' + (j.id === moi.id ? '.cri-mien' : ''), {}, h('span', {}, j.place || ''), jetonJoueur(j), h('b', {}, j.monstre.nom), h('small', {}, r ? signe(r.gain) : ''), h('em', {}, kg(j.pos))); })); }
    // Un seul geste : toucher sa proie. Tout le monde choisit en même temps.
    function choix() {
      var A = S.assaut, autres = S.joueurs.filter(function (j) { return j.id !== moi.id && j.monstre; }), libres = autres.filter(function (j) { return (A.visees[j.id] || 0) < A.limite; }), fait = A.faits.indexOf(moi.id) >= 0; if (!libres.length) libres = autres;
      if (!moiJ().monstre) return simple('Tu entres à la prochaine partie', 'Regarde-les se dévorer.'); if (fait) return { el: h('div.cri-carte', {}, crie >= 0 && proie !== null ? portraitDe(proie, '.cri-grand') : null, h('h1', {}, proie !== null ? 'Tu attaques ' + beteDe(S, proie) : 'C’est noté'), h('p.cri-sous', {}, attend(S.joueurs.filter(function (j) { return j.monstre && A.faits.indexOf(j.id) < 0; }).map(function (j) { return j.nom; }), 'En piste !'))) };
      return { el: h('div.cri-choix', {}, h('h1', {}, 'Qui veux-tu manger ?'), h('p.cri-suite', {}, 'Vous referez ' + aQui(S)), A.forme === 'normal' && !A.finale ? null : mise(S), h('div.cri-proies' + (autres.length > 4 ? '.cri-trois' : ''), {}, autres.map(function (j) { var non = libres.indexOf(j) < 0, e = enjeu(j); return h('button', { type: 'button', disabled: non, style: '--p:' + j.couleur, onclick: function () { proie = j.id; crie = S.cle; Effets.vibrer('bien'); jouer({ a: 'choix', cible: j.id }); [].forEach.call(corps.querySelectorAll('button'), function (b) { b.disabled = true; }); } }, D.portrait(j.monstre.genes, j.couleur), h('b', {}, j.monstre.nom), h('small', {}, non ? 'déjà deux fois visé' : j.nom + ', ' + kg(j.pos)), h('em', {}, j.pos <= A.maigre ? 'plus que les os' : '± ' + (e[0] < e[1] ? e[0] + ' à ' : '') + e[1] + ' kg')); }))) };
    }
    function attend(l, sinon) { return l.length ? 'On attend ' + (l.length > 3 ? l.length + ' joueurs' : liste(l)) + '.' : sinon; }
    // Ce qui se joue contre celui-là : d'un cheveu, ou de loin.
    function enjeu(j) { var A = S.assaut, m = Math.min(moiJ().pos, j.pos) * A.fois; return [Math.max(1, Math.round(A.part[0] * m)), Math.max(1, Math.round(A.part[1] * m))]; }
    function portraitDe(id, classe) { var j = joueurDe(S, id); return j && j.monstre ? D.portrait(j.monstre.genes, j.couleur, classe) : null; }
    function rappel() { var A = S.assaut, p = A.proies[moi.id], l = S.joueurs.filter(function (j) { return A.proies[j.id] === moi.id && j.id !== p; }).map(function (j) { return beteDe(S, j.id); }); return p === undefined ? '' : 'Tu attaques ' + beteDe(S, p) + (l.length ? '. ' + liste(l) + (l.length > 1 ? ' t’attaquent' : ' t’attaque') : '') + '.'; }
    function face() {
      var A = S.assaut, R = Q.Ruban(), M = decoder(A.modele); if (A.proies[moi.id] !== undefined && fautMicro()) return { el: h('div.cri-carte', {}, h('h1', {}, 'Ouvre ton micro'), boutonMicro()) };
      return { el: h('div.cri-carte.cri-face', {}, h('p.cri-qui', {}, rappel()), h('h1', {}, 'Écoute bien'), h('p.cri-suite', {}, majuscule(aQui(S))), A.forme === 'normal' && !A.finale ? null : mise(S), R, h('p.cri-sous', {}, 'Dans un instant, refaites-le tous ensemble. Le téléphone devant la bouche !')), vivre: function () { var t = depuis() - D.FACE; R.peindre({ modele: M, tete: t > 0 && t < V.duree(M) ? t : null, essai: null }); } };
    }
    function crier() {
      var A = S.assaut; if (monTour()) return fautMicro() ? { el: h('div.cri-carte', {}, h('h1', {}, 'À vous !'), boutonMicro()) } : crieur('cri', { titre: 'Criez tous !', sous: A.forme === 'normal' && !A.finale ? null : mise(S) });
      if (A.proies[moi.id] === undefined) return simple('Ils crient tous !', 'Tu entres à la prochaine partie.'); if (X && X.vivre && X.crie) return null; return simple('Envoyé !', attend(S.joueurs.filter(function (j) { return j.monstre && A.envoyes.indexOf(String(j.id)) < 0; }).map(function (j) { return j.nom; }), 'La Grande Oreille mesure…'));
    }
    // Ta note monte, puis tes combats tombent l'un après l'autre, en même temps qu'à l'écran.
    function verdict() {
      var A = S.assaut, r = A.notes[moi.id], M = r ? D.morsures(S, moi.id) : [], n = h('b.cri-note', {}, '0'), vu = -1, fin = h('p.cri-issue'), dit = false, total = 0, mot = A.empruntes.indexOf(moi.id) >= 0 ? 'On n’a entendu que les autres. Crie plus près du micro !' : r && !r.note ? 'Pas un son de toi.' : ''; if (!r) return simple('Ça mord !', 'Tu entres à la prochaine partie.');
      var L = M.map(function (m) { var c = m.c, id = c.a === moi.id ? c.b : c.a, R = A.notes[id], k = c.g === null ? 0 : c.g === moi.id ? c.kilos : -c.kilos, j = joueurDe(S, id), e = h('li', { style: '--p:' + (j || {}).couleur }, portraitDe(id), h('div', {}, h('b', {}, beteDe(S, id)), h('small', {}, noteDe(r, R) + ' contre ' + noteDe(R, r))), h('em' + (k > 0 ? '.cri-bien' : k < 0 ? '.cri-mal' : ''), {}, k ? signe(k) + '\u00a0kg' : c.g === null ? 'égalité' : 'que des os')); e.style.visibility = 'hidden'; return { e: e, t: m.t + D.CHOC - D.COUP, k: k }; }), apres = L.length ? L[L.length - 1].t + 0.6 : D.COUP;
      var x_ = { gagne: 0, el: h('div.cri-carte.cri-verdict', {}, h('div.cri-ma-note', {}, h('div', {}, n, h('small', {}, 'sur 100')), barres(r, A.forme)), mot ? h('p.cri-sous', {}, mot) : null, h('ul.cri-combats', {}, L.map(function (x) { return x.e; })), fin), vivre: function () { var t = sc && sc.pret() ? sc.temps() : depuis(), k = Math.round(r.note * borne((t - 0.25) / (D.COUP - 0.45), 0, 1)); if (k !== vu) { vu = k; n.textContent = k; } L.forEach(function (x) { if (x.la || t < x.t) return; x.la = 1; x.e.style.visibility = ''; x.e.classList.add('cri-pose'); Effets.vibrer(x.k > 0 ? 'bien' : x.k < 0 ? 'choc' : 'touche'); total += x.k; x_.gagne = total; enTete(); }); if (!dit && t > apres) { dit = true; remplir(fin, h('strong.' + (total > 0 ? 'cri-bien' : total < 0 ? 'cri-mal' : 'cri-egal'), {}, total > 0 ? 'Tu prends ' + kg(total) : total < 0 ? 'Tu perds ' + kg(-total) : 'Tu gardes tes kilos')); } } }; return x_;
    }
    function bilan() { var r = S.resultat.lignes[moi.id], j = moiJ(); return { el: h('div.cri-carte', {}, r ? [h('b.cri-note.' + (r.gain > 0 ? 'cri-plus' : r.gain < 0 ? 'cri-moins' : 'cri-zero'), {}, signe(Math.round(r.gain))), h('small', {}, Math.abs(Math.round(r.gain)) > 1 ? 'kilos cette manche' : 'kilo cette manche'), h('p.cri-sous', {}, (j.place === 1 ? 'Tu es en tête' : 'Tu es ' + j.place + 'e sur ' + S.joueurs.filter(function (x) { return x.monstre; }).length) + ', à ' + kg(j.pos) + '.')] : h('h1', {}, 'Tu entres à la prochaine partie'), pret(S.manche >= S.total ? 'Voir les mutations' : 'Manche suivante'), social() ? null : tableau(true)) }; }
    function mutation() {
      var m = (S.mutations || []).filter(function (x) { return x.id === moi.id; })[0], j = moiJ(), a = m && joueurDe(S, m.de);
      var dos = m && ['dos', 'queue', 'ailes'].indexOf(m.quoi) >= 0; // ce qui pousse derrière se photographie de profil
      return { el: h('div.cri-carte', {}, m && j.monstre ? [h('h1', {}, j.monstre.nom + ' a muté'), social() || !sc ? h('div.cri-contre', {}, D.portrait(j.monstre.genes, j.couleur, '', dos), h('b', {}, '→'), D.portrait(m.genes, j.couleur, '.cri-apres', dos)) : null, h('p.cri-sous', {}, 'Il garde ' + m.texte + '. Il t’attend pour la prochaine soirée.'), a ? h('button.lien', { type: 'button', onclick: function () { var c = V.decoder(m.cri); if (!c || Son.refuse()) return; Son.ouvrir(true); setTimeout(function () { Z.crier(m.genes, c, m.cri, { seul: true }); }, 30); } }, '🔊 Écouter son nouveau cri') : null] : h('h1', {}, 'Les monstres mutent'), offrir(), pret('Voir la fin')) };
    }
    function fin() { var c = (S.classement || []).filter(function (x) { return x.id === moi.id; })[0], j = moiJ(); return { el: h('div.cri-carte', {}, c && j.monstre ? [social() || !sc || c.place > 1 ? portraitDe(moi.id, '.cri-grand') : null, h('h1', {}, c.place === 1 ? 'Tu règnes sur l’arène !' : c.place + 'e, avec ' + kg(c.pos)), h('p.cri-sous', {}, (j.monstre ? j.monstre.nom + ' rejoint ton bestiaire. ' : '') + majuscule(c.lecon) + '.')] : h('h1', {}, 'L’arène ferme'), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.note', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall'), social() ? null : h('ol.cri-tableau', {}, (S.classement || []).map(function (x) { return h('li' + (x.id === moi.id ? '.cri-mien' : ''), {}, h('span', {}, x.place), h('span.pion', { style: '--c:' + x.couleur }, x.emoji), h('b', {}, beteDe(S, x.id)), h('small'), h('em', {}, kg(x.pos))); }))) }; }
    function majuscule(t) { return String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1); }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + nomDe(S, o.cible) + '.');
      return h('div.don', {}, h('b', {}, '🎁 Tu règnes : offre une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🤸') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    var ECRANS = { atelier: atelier, parade: parade, choix: choix, face: face, cri: crier, verdict: verdict, bilan: bilan, mutation: mutation, fin: fin };
    function signature() {
      var p = S.phase, A = S.assaut, q = [p, S.cle, social()]; if (p === 'atelier') q.push(etatMicro(), jePret(), S.moi && S.moi.prevu, S.moi && S.moi.essais, (moiJ().monstre || {}).nom, S.joueurs.map(function (j) { return j.pret ? 1 : 0; }).join('')); if (p === 'choix' && A) q.push(A.faits.join(), JSON.stringify(A.visees)); if (p === 'face') q.push(etatMicro()); if (p === 'cri' && A) q.push(etatMicro(), A.envoyes.join());
      if (p === 'bilan' || p === 'mutation') q.push(jePret(), JSON.stringify(S.offre), S.joueurs.map(function (j) { return j.pret ? 1 : 0; }).join('')); if (p === 'fin') q.push(JSON.stringify(S.classement)); return q.join('|');
    }
    function peindre() {
      var k = signature(), meme, y; if (k === cle) return; meme = !!cle && cle.indexOf(S.phase + '|' + S.cle + '|') === 0; if (meme && E.actif()) return; cle = k; y = ECRANS[S.phase] ? ECRANS[S.phase]() : simple('', ''); if (!y) return; E.annuler(); X = y; if (meme) X.el.classList.add('cri-meme'); el.classList.toggle('cri-tour', S.phase === 'cri'); var haut = meme ? corps.scrollTop : 0; remplir(corps, X.el); corps.scrollTop = haut;
    }

    // ----- la pénalité prend tout l'écran -----
    function trinquer() {
      var v = S.phase === 'bilan' || S.phase === 'mutation' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) ? S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0] : null; if (plein && v && plein.n === v.n && plein.boit === v.boit) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🤸'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, majuscule(v.motif)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; agir({ type: 'echanger', n: v.n }); } }, 'Plutôt un gage de sport') : null);
      plein.n = v.n; plein.boit = v.boit; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('Criaturas', h('div', {}, regles(), Micro.possible() ? h('div.rang', {}, h('button.secondaire', { type: 'button', onclick: function () { sansMicro = !sansMicro; outils.fermer(); dire(sansMicro ? 'Tu dessines tes cris du doigt.' : 'Tu cries dans le micro.'); revoir(); } }, sansMicro ? '🎙️ Crier dans le micro' : '👆 Dessiner mes cris du doigt')) : null, hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // Avec la télé, le téléphone est une manette. Si elle s'éteint, l'arène revient toute seule. Pour choisir, compter ou lire, elle s'efface.
    // Pour naître, la scène du téléphone ne montre que son propre monstre : la boue suit sa voix, puis il en sort.
    function scene_(s) {
      if (s.phase !== 'atelier') return s; var j = joueurDe(s, moi.id), m = j && j.monstre, vieux = !!(s.moi && s.moi.prevu); return Object.assign({}, s, { phase: 'naissance', cle: s.cle + '/' + (m ? m.nom : '') + (s.moi ? s.moi.essais : '') + (vieux ? 'v' : ''), naissance: m ? { id: moi.id, etape: vieux ? 'retour' : 'eclot', cri: m.cri } : { id: moi.id, etape: 'bruit' } });
    }
    function monter() { var veut = !social(); if (veut && !sc) { sc = D.Scene({ moi: moi.id, bruit: function (q, d) { if (sonore()) Z.bruit(q, d); } }); zone.appendChild(sc.el); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('cri-social', !sc); el.classList.toggle('cri-vue', !!sc && ['choix', 'bilan', 'parade'].indexOf(S.phase) < 0 && !(S.phase === 'atelier' && !moiJ().monstre && (fautMicro() || S.moi && S.moi.monstres.length > 0))); el.setAttribute('data-p', S.phase); }
    function etat() { document.body.setAttribute('data-etat', monTour() || S.phase === 'choix' ? 'joue' : S.assaut ? 'regarde' : 'attend'); }
    function enTete() { var j = moiJ(), m = j.monstre, t = m ? m.nom : j.nom || moi.nom, A = S.assaut, p = m && ['atelier', 'parade'].indexOf(S.phase) < 0 ? S.phase === 'verdict' && A && A.avant && A.avant[moi.id] !== undefined ? kg(A.avant[moi.id] + (X && X.gagne || 0)) : kg(j.pos) + (j.place && S.joueurs.some(function (x) { return x.place > 1; }) ? ', ' + (j.place === 1 ? 'en tête' : j.place + 'e') : '') : ''; if (titre.vu !== t) { titre.vu = t; titre.textContent = t; } if (poids.vu !== p) { poids.vu = p; poids.textContent = p; } el.style.setProperty('--c', couleur()); }
    // À toi : le téléphone le dit dans la main, pour qui regarde la télé.
    function prevenir() { var k = S.phase === 'cri' && monTour() ? S.cle : ''; if (k && k !== tourDit) Effets.vibrer('alerte'); tourDit = k; }
    function tourner() {
      if (!vivant) return; requestAnimationFrame(tourner); if (window.LAIP_essais) return; battre();
    }
    function battre() {
      if (document.hidden) return; if (!S.pause) E.pas(); else if (E.actif()) E.annuler(); if (X && X.vivre) X.vivre(); var r; if (sonore()) { if (muet(S)) Musique.silence(); dire_(S, depuis()); }
      if (S.phase === 'cri' && monTour() && !E.actif()) { r = Math.ceil(reste()); if (r !== secondes && r <= 3 && r > 0 && !S.pause) Effets.vibrer('touche'); secondes = r; }
    }
    requestAnimationFrame(tourner);
    el.addEventListener('touchmove', function (e) { if (e.cancelable && e.target.closest && e.target.closest('.cri-pad, .cri-zone')) e.preventDefault(); }, { passive: false });
    if (Reprise.dit.micro === false) Reprise.noter('micro'); Reprise.suivre(function () { return sansMicro ? [] : ['micro']; });
    return { el: el, scene: function () { return sc; }, battre: battre, ecoute: E,
      trame: function (t) { if (sc) sc.recevoir(t); },
      fin: function () { vivant = false; Son.plafonner(false); Reprise.suivre(null); E.annuler(); Z.taire(); if (sc) sc.fin(); if (Micro.flux || Micro.attend) Micro.fermer(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); },
      maj: function (s, l) {
        var neuf = s.phase + s.cle !== S.phase + S.cle, a; S = s; if (l) live = l; if (neuf) { arriveeA = performance.now(); if (s.phase === 'atelier') vif = {}; if (s.phase === 'choix') proie = null; } if (s.phase === 'atelier' && !(joueurDe(s, moi.id) || {}).pret && !neuf && !joueurDe(s, moi.id).monstre) pretDit = null; monter(); if (sc) sc.charger(scene_(s)); enTete(); peindre(); trinquer(); etat(); prevenir();
        if (neuf && s.phase === 'face' && sonore()) { a = joueurDe(s, s.assaut.meneurs[0]); if (a && a.monstre) Z.preparer(a.monstre.genes, s.assaut.modele); }
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, cle = null, vivant = true, X = null, dire_ = Presentateur(), tic = 0, avant = 0, muteVue = -1;
    Son.plafonner(true); var zone = h('div.cri-zone-tv'), haut = h('div.cri-haut', { 'aria-live': 'polite' }), cote = h('div.cri-cote'), bas = h('div.cri-bas'), notes = h('div.cri-notes'), sc = D.Scene({ tele: true, bruit: Z.bruit }); zone.appendChild(sc.el);
    var el = h('div.tv.cri-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), sablier()), haut, cote, bas, notes);
    function pion(j) { return j ? jetonJoueur(j) : null; }
    function tableau(etiquette) { var l = S.joueurs.filter(function (j) { return j.monstre; }).sort(function (a, b) { return b.pos - a.pos; }); return h('ol.cri-tableau' + (l.length > 6 ? '.cri-dense' : ''), {}, l.map(function (j) { var x = etiquette(j) || ['', '']; return h('li', { style: '--c:' + j.couleur }, h('span', {}, j.place || ''), pion(j), h('b', {}, j.monstre.nom, h('small', {}, j.nom)), h('i.cri-' + (x[1] || 'rien'), {}, x[0]), h('em', {}, kg(j.pos))); })); }
    function verres() { return S.verres.length ? h('div.verres', {}, S.verres.map(function (v) { var j = joueurDe(S, v.id); return h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🤸'), h('div', {}, h('b', {}, (j ? j.nom : '?') + (v.boit ? ' boit ' + v.texte : ' : ' + v.texte)), h('small', {}, majuscule(v.motif)))); })) : null; }
    function majuscule(t) { return String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1); }
    function gros(t, sous) { return [h('h1', {}, t), sous ? h('p', {}, sous) : null]; }
    // Chaque moment : ce qui s'écrit en haut, à droite, en bas, et ce qui bouge.
    var MOMENTS = {
      atelier: function () { var l = S.joueurs.filter(function (j) { return !j.bot; }), n = l.filter(function (j) { return j.ne; }).length; return { cote: [h('h1', {}, 'Tous ensemble :', h('br'), 'un bruit ridicule !'), Q.Liens(), h('p.cri-prets', {}, l.map(function (j) { return h('span.pion' + (j.pret ? '.cri-ok' : j.ne ? '.cri-la2' : ''), { style: '--c:' + j.couleur }, j.emoji); })), h('p.cri-sous', {}, n ? n + (n > 1 ? ' monstres sont nés' : ' monstre est né') + '. On les découvre dès que tout le monde est prêt.' : 'Chacun sur son téléphone, et il devient un monstre.')] }; },
      parade: function () {
        var t = h('div.cri-nee'), vu = -1, l = []; return { bas: t, vivre: function () { var q = enParade(S, sc.pret() ? sc.temps() : depuis()), j = q.n && joueurDe(S, q.n.id), m = j && j.monstre, k; if (q.i !== vu) { vu = q.i; l = []; t.style.visibility = 'hidden'; if (m) { l = q.n.retour || S.parade.pas < 2.4 ? [] : [].slice.call(pastilles(q.n).children); remplir(t, [h('h1', { style: '--c:' + j.couleur }, m.nom), h('p', {}, 'Le monstre ' + de(j.nom) + (q.n.retour ? ' est de retour' + (m.mutation ? '. Il garde ' + m.mutation.texte + '.' : '.') : ' : ' + G.FAMILLES[m.genes.famille].dit + '.')), l.length ? h('ul.cri-legende', {}, l) : null]); } } if (m && q.t > (D.NEE - 0.4) * q.r && t.style.visibility) { t.style.visibility = ''; Z.bruit('pop', { n: 1 }); } if (!m && q.i >= S.parade.ordre.length) t.style.visibility = 'hidden'; } };
      },
      choix: function () {
        var A = S.assaut, un = A.n === 1; return { cote: [h('p.cri-manche', {}, 'Assaut ' + A.n + ' sur ' + A.total), h('h1', {}, 'Qui va manger qui ?'), un ? h('ol.cri-etapes', {}, h('li', {}, h('b', {}, 'Choisis ta proie'), ' sur ton téléphone.'), h('li', {}, h('b', {}, 'Refaites tous le même cri'), ', en même temps.'), h('li', {}, h('b', {}, 'Le plus ressemblant mord l’autre.'))) : h('div.cri-annonce', {}, mise(S), h('p', {}, 'Vous referez ' + aQui(S) + '.')), un && S.joueurs.length > 8 ? h('p.cri-prets', {}, S.joueurs.map(function (j) { return h('span.pion' + (A.faits.indexOf(j.id) >= 0 ? '.cri-ok' : ''), { style: '--c:' + j.couleur }, j.emoji); })) : tableau(function (j) { return A.faits.indexOf(j.id) >= 0 ? ['✓', 'ok'] : ['…', 'cherche']; })] };
      },
      face: function () { var A = S.assaut, R = Q.Ruban(), M = decoder(A.modele); return { haut: h('div.cri-affiche', {}, h('span', {}, 'Écoutez'), A.meneurs.map(function (id) { return h('b', { style: '--c:' + (joueurDe(S, id) || {}).couleur }, beteDe(S, id)); })), bas: [forme(A), R], vivre: function () { var t = (sc.pret() ? sc.temps() : depuis()) - D.FACE; R.peindre({ modele: M, essai: null, tete: t > 0 && t < V.duree(M) ? t : null }); } }; },
      cri: function () { var A = S.assaut, R = Q.Ruban(), M = decoder(A.modele); return { haut: gros('Criez tous !', 'Refaites ' + aQui(S) + ', le téléphone devant la bouche.'), bas: [forme(A), R, h('div.cri-envoyes', {}, S.joueurs.filter(function (j) { return j.monstre; }).map(function (j) { return h('span.pion' + (A.envoyes.indexOf(String(j.id)) >= 0 ? '.cri-ok' : ''), { style: '--c:' + j.couleur }, j.emoji); }))], vivre: function () { R.peindre({ modele: M, essai: null, tete: null }); } }; },
      verdict: verdict,
      bilan: function () { var r = S.resultat; return { cote: [h('p.cri-manche', {}, S.manche < S.total ? 'Manche ' + S.manche + ' sur ' + S.total : 'Dernière manche'), h('h1', {}, S.parole), tableau(function (j) { var x = r.lignes[j.id]; return x ? [signe(Math.round(x.gain)), x.gain > 0 ? 'plus' : x.gain < 0 ? 'moins' : 'zero'] : null; }), verres()] }; },
      mutation: function () { var L = S.mutations || [], t = h('div.cri-nee'); muteVue = -2; return { haut: gros('Chacun garde un morceau de sa proie'), bas: [t, verres()], vivre: function () { var i = sc.pret() ? sc.mute() : Math.min(L.length - 1, Math.floor(depuis() / 3)), m = L[i], j = m && joueurDe(S, m.id); if (i === muteVue) return; muteVue = i; remplir(t, m && j && j.monstre ? [h('h1', { style: '--c:' + j.couleur }, j.monstre.nom), h('p', {}, 'garde ' + m.texte + '.')] : h('p', {}, L.length ? 'Ils reviendront la prochaine fois, avec ce qu’ils ont pris.' : 'Personne n’a rien gardé ce soir.')); } }; },
      fin: function () { var C = S.classement || [], b = S.meilleur, j = b && joueurDe(S, b.id), dit = false; return { cote: [h('h1', {}, S.parole), h('ol.cri-tableau.cri-final' + (C.length > 5 ? '.cri-dense' : ''), {}, C.map(function (c) { return h('li', { style: '--c:' + c.couleur }, h('span', {}, c.place), h('span.pion', {}, c.emoji), h('b', {}, beteDe(S, c.id), h('small', {}, c.lecon.indexOf(beteDe(S, c.id)) === 0 ? majuscule(c.lecon.slice(beteDe(S, c.id).length + 1)) : majuscule(c.lecon))), h('i'), h('em', {}, kg(c.pos))); })), j && b.note >= 40 ? h('p.cri-sous.cri-cri', {}, '🏆 Le cri de la soirée : ' + j.nom + ', ' + b.note + ' sur 100.') : null], vivre: function () { var g; if (dit || !b || depuis() < 4.2 || depuis() > 12) return; dit = true; g = joueurDe(S, b.id); if (g && g.monstre) Z.crier(g.monstre.genes, V.decoder(b.code), b.code); } }; }
    };
    function forme(d) { var F = V.FORMES[d.forme]; return h('div.cri-forme-tv', {}, h('span.cri-ico', {}, F.icone), h('div', {}, h('b', {}, d.finale ? 'Dernier assaut' : F.nom), h('small', {}, d.finale ? 'Un cri moitié-moitié, tout vaut double.' : F.dit)), d.fois > 1 ? h('em', {}, fois(d.fois)) : null); }
    // Une plaque par joueur, rangées comme les monstres à l'écran : la note mesurée, ce qui la compose, et les kilos à chaque morsure.
    function plaque(id, r, large) { var j = joueurDe(S, id), n = h('b.cri-note', {}, '0'), k = h('strong'), e = h('div.cri-plaque', { style: '--c:' + (j || {}).couleur }, h('p', {}, pion(j), large ? h('span', {}, j ? j.nom : '?') : null), large ? h('div.cri-mesure', {}, n, barres(r, S.assaut.forme), k) : [n, k]); e.n = n; e.k = k; e.r = r; e.id = id; e.kg = 0; e.vu = -1; return e; }
    function verdict() {
      var A = S.assaut, l = D.camp(S), N = l.length, M = D.morsures(S), ordre = N < 3 ? l : l.map(function (id, i) { return [id, Math.sin(D.tour(N, i)) + i * 1e-4]; }).sort(function (a, b) { return a[1] - b[1]; }).map(function (x) { return x[0]; }), P = ordre.filter(function (id) { return A.notes[id]; }).map(function (id) { return plaque(id, A.notes[id], N < 6); }), par = {}, fini = 0; P.forEach(function (e) { par[e.id] = e; });
      // Deux combattants à égalité d'arrondi : la virgule dit qui l'emporte.
      M.forEach(function (m) { var a = par[m.c.a], b = par[m.c.b]; if (a && b && a.r.note === b.r.note && a.r.note) a.fin = b.fin = 1; });
      function kilos(e, k, gagne) { if (!e) return; e.kg = Math.round((e.kg + k) * 10) / 10; e.k.textContent = signe(e.kg) + ' kg'; e.k.classList.toggle('cri-cent', Math.abs(e.kg) >= 100); e.classList.remove('cri-gagne', 'cri-perd', 'cri-pose'); void e.offsetWidth; e.classList.add(e.kg > 0 || !e.kg && gagne ? 'cri-gagne' : 'cri-perd', 'cri-pose'); }
      return { notes: P, vivre: function () {
        var t = sc.pret() ? sc.temps() : depuis(), u = borne((t - 0.25) / (D.COUP - 0.45), 0, 1), son = 0; P.forEach(function (e) { var k = Math.round(e.r.note * u); if (k !== e.vu) { e.vu = k; e.n.textContent = k; son = Math.max(son, k); } }); if (son && t < D.COUP) Z.note(son); if (!fini && t > D.COUP - 0.12) { fini = 1; Z.noteFinie(true); P.forEach(function (e) { if (e.fin) e.n.textContent = virgule(e.r.juste); }); }
        M.forEach(function (m) { if (m.la || t < m.t + D.CHOC - D.COUP) return; m.la = 1; if (m.c.g === null) return; kilos(par[m.c.g], m.c.kilos, true); kilos(par[m.c.p], -m.c.kilos); });
      } };
    }
    function signature() { var p = S.phase, q = [p, S.cle]; if (p === 'atelier') q.push(S.joueurs.map(function (j) { return j.pret ? 2 : j.ne ? 1 : 0; }).join('')); if (p === 'choix' && S.assaut) q.push(S.assaut.faits.join()); if (p === 'cri' && S.assaut) q.push(S.assaut.envoyes.join()); if (p === 'bilan' || p === 'mutation') q.push(JSON.stringify(S.verres)); if (p === 'fin') q.push(JSON.stringify(S.classement)); return q.join('|'); }
    function peindre() {
      var k = signature(), meme; if (k === cle) return; meme = !!cle && cle.indexOf(S.phase + '|' + S.cle) === 0; cle = k; X = MOMENTS[S.phase] ? MOMENTS[S.phase]() : {}; [[haut, 'haut'], [cote, 'cote'], [bas, 'bas'], [notes, 'notes']].forEach(function (q) { var v = X[q[1]]; q[0].classList.toggle('cri-vide', !v); q[0].classList.toggle('cri-meme', meme); remplir(q[0], v || null); }); cote.classList.toggle('cri-foule', S.joueurs.length > 8); notes.classList.toggle('cri-serrees', S.joueurs.length > 5); notes.classList.toggle('cri-cinq', S.joueurs.length === 5); el.setAttribute('data-p', S.phase);
    }
    function battre() {
      if (document.hidden) return; if (muet(S)) Musique.silence(); if (S.pause) return; if (X && X.vivre) X.vivre(); dire_(S, sc.pret() ? sc.temps() : depuis());
    }
    // Trente fois par seconde suffisent à ce qui n'est pas la 3D.
    function tourner(t) { if (!vivant) return; requestAnimationFrame(tourner); if (window.LAIP_essais || t - avant < 30) return; avant = t; battre(); }
    requestAnimationFrame(tourner); tic = setInterval(function () { if (muet(S)) Musique.silence(); }, 400);
    return { el: el, scene: sc, battre: battre, trame: function (t) { sc.recevoir(t); }, fin: function () { vivant = false; Son.plafonner(false); clearInterval(tic); sc.fin(); Z.taire(); },
      maj: function (s) {
        var neuf = s.phase + s.cle !== S.phase + S.cle; S = s; sc.charger(s); peindre(); if (!neuf) return; if (s.phase === 'cri') Z.gong(); else if (s.phase === 'choix' || s.phase === 'bilan') Z.page();
        var a = s.phase === 'face' && s.assaut ? joueurDe(s, s.assaut.meneurs[0]) : null; if (a && a.monstre) setTimeout(function () { Z.preparer(a.monstre.genes, s.assaut.modele); }, 60);
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi) {
    var j = joueurDe(s, moi.id), l = s.moi ? s.moi.monstres : []; return h('div.cri-attente', {}, h('p', {}, 'Fais un bruit ridicule au micro : il devient ton monstre. Grave, il est lourd. Aigu, il a des ailes. Long, il a plein de pattes. Puis vous criez tous en même temps, et le plus ressemblant dévore l’autre.'),
      l.length ? [h('h2', {}, 'Ton bestiaire'), bestiaire(l.map(function (m) { return Object.assign({ couleur: j ? j.couleur : moi.couleur }, m); })), h('p.note', {}, 'Tu pourras en ressortir un, ou en faire naître un nouveau. Tu en gardes six.')] : null);
  }
  return { icone: '🐸', depart: 'Ouvrir l’arène', duree: 'Longueur de la soirée', trinque: 'À chaque manche, qui perd le plus de kilos trinque, s’il en perd au moins cinq et s’il est seul dans ce cas. À la fin, à trois et plus, le plus lourd offre une pénalité.', signature: function (s) { return [s.moi && s.moi.monstres.map(function (m) { return m.id + m.soirees; }), s.joueurs.map(function (j) { return j.victoires + j.couleur; })]; }, etiquette: function (j, s) { return (j.bot ? 'monstre IA' : j.victoires ? j.victoires + (j.victoires > 1 ? ' arènes dominées' : ' arène dominée') : 'première arène') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
