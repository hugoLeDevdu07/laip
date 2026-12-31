// Criaturas, côté écrans : le téléphone où l'on crie, et la télé. L'arène en 3D est dans criaturas-dessin.js, l'écoute et le ruban dans criaturas-cri.js, les bruits dans criaturas-sons.js.
var Modules = window.Modules || {};
Modules.criaturas = (function () {
  var D = CriaturasDessin, V = CriaturasVoix, G = CriaturasGenes, Q = CriaturasCri, Z = CriaturasSons, borne = V.borne, FACE = 1.5, ORGANE = { a: 'cri', b: 'echo' };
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
  function muet(s) { var n = s.naissance; return s.phase === 'cri' || s.phase === 'echo' || s.phase === 'face' || s.phase === 'naissance' && !!n && (n.etape !== 'bruit' || !n.cri); }
  function decoder(code) { if (!code) return null; if (decoder.k !== code) { decoder.k = code; decoder.c = V.decoder(code); } return decoder.c; }
  // Le cri d'un joueur IA, ou de qui n'est plus là, est connu dès le départ : l'arène le fait pousser à son monstre.
  function doublure(s) { var d = s.duel, j = d && joueurDe(s, d.tour); return d && d.tour && (s.phase === 'cri' || s.phase === 'echo') && j && (j.bot || !j.connecte) && d.codes[d.tour] || null; }
  // Ce que dit la voix à l'éclosion, une fois que le monstre a poussé son cri.
  function presenter(s) { var n = s.naissance, j = n && joueurDe(s, n.id), m = j && j.monstre; if (!m || n.etape === 'bruit') return ''; return n.etape === 'retour' ? m.nom + ' est de retour.' + (m.mutation ? ' Il a muté : ' + m.mutation.texte + '.' : '') : m.nom + ' : ' + n.legende.map(function (x) { return x[1]; }).join(', ') + '.'; }
  function Presentateur() { var dit = ''; return function (s) { var n = s.naissance, c; if (!s.options.voix || s.pause || !n || n.etape === 'bruit' || dit === s.cle) return; c = decoder(n.cri); if (depuis() > D.CRI + (c ? V.duree(c) : 1) + 0.15) { dit = s.cle; Voix.dire(presenter(s)); } }; }

  // ---------- morceaux communs ----------
  // « de Karim », mais « d'Ana ».
  function de(nom) { return (/^[aeiouàâäéèêëîïôöûüœæ]/i.test(nom) ? 'd’' : 'de ') + nom; }
  function pastilles(n) { return h('ul.cri-legende', {}, (n.legende || []).map(function (x) { return h('li', {}, Q.picto(x[0]), h('b', {}, MOTS[x[0]] || ''), h('span', {}, x[1])); })); }
  function barres(r, forme) { return h('ul.cri-barres', {}, [['Mélodie', r.melodie], ['Rythme', r.rythme], ['Grain', r.matiere]].concat(typeof r.ton === 'number' ? [[MOTS[forme] || 'Voix', r.ton]] : []).map(function (x) { return h('li', {}, h('span', {}, x[0]), h('i', {}, h('i', { style: 'width:' + x[1] + '%' }))); })); }
  function carteDe(cle) { var F = V.FORMES[cle]; return [h('span.cri-ico', {}, F.icone), h('b', {}, F.nom), h('em', {}, fois(F.fois))]; }
  function regles() {
    return h('div.cri-regles', {}, h('p', {}, h('b', {}, 'Ton bruit fait ton monstre.'), ' Chaque bruit a son corps, et aucun ne vaut mieux qu’un autre : tous pèsent cent kilos au départ.'), Q.Liens(),
      h('p', {}, h('b', {}, 'Pour attaquer, refais ton cri.'), ' Ta proie doit l’imiter. La Grande Oreille compare la mélodie, le rythme et le grain, jamais ta voix : grave ou aiguë, c’est pareil. Le meilleur mord l’autre.'),
      h('p', {}, h('b', {}, 'Plus tu gagnes de loin, plus tu manges'), ', de 11 à 30 % du plus léger des deux. Déformer ton cri est plus dur, mais la bouchée vaut une fois et demie ou le double, dans les deux sens. À la dernière manche, tout vaut encore une fois et demie.'),
      h('p', {}, h('b', {}, 'Tu ne te bats pas ? Vote.'), ' Si tu as l’oreille juste, tu ramasses des miettes sur la bouchée.'), h('p', {}, 'À la fin de la soirée, ton monstre garde un morceau de celui qu’il a le plus mangé. Il reviendra avec, mais il pèsera cent kilos, comme les autres.'));
  }
  function bestiaire(l) {
    return h('ul.cri-bestiaire', {}, l.map(function (m) { return h('li', {}, D.portrait(m.genes, m.couleur), h('div', {}, h('b', {}, m.nom), h('small', {}, G.FAMILLES[m.genes.famille].nom + ', ' + soirees(m.soirees) + (m.gagnes ? ', ' + m.gagnes + (m.gagnes > 1 ? ' duels gagnés' : ' duel gagné') : '')), m.mutations.length ? h('small', {}, 'Il garde ' + m.mutations[m.mutations.length - 1] + '.') : null)); }));
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, sc = null, cle = null, vues = {}, plein = null, vivant = true, X = null, sansMicro = false, proie = null, bouton = null, pretDit = null, tourDit = '', secondes = 0, dire_ = Presentateur(), joue = null, arriveeA = 0, vif = {}, derniereNote = 0;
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
    function monTour() { var n = S.naissance, d = S.duel; return S.phase === 'naissance' ? !!n && n.id === moi.id && n.etape === 'bruit' && !n.cri : (S.phase === 'cri' || S.phase === 'echo') && !!d && d.tour === moi.id && !d.codes[moi.id]; }
    function cote() { var d = S.duel; return !d ? null : d.a === moi.id ? 'a' : d.b === moi.id ? 'b' : null; }

    // ----- crier -----
    var E = Q.Ecoute({
      micro: auMicro, long: function () { return S.duel ? V.LONGUEST : V.LONG; }, modele: function () { return S.duel ? decoder(S.duel.modele) : null; }, doigt: function (hz, v) { if (sonore() || v === 0) Z.doigt(hz, v); },
      flux: function (n, d) { if (monTour()) jouer({ a: 'flux', n: n, d: d }); }, vide: function () { Effets.vibrer('rate'); if (X && X.dire) X.dire(sourd() && !sansMicro ? 'Le micro s’est fermé : touche-le pour le rouvrir.' : sansMicro ? 'Glisse le doigt pour faire monter la voix.' : 'Je n’ai rien entendu. Plus fort !', 'mal'); if (sourd() && !sansMicro) { cle = ''; peindre(); } },
      calme: function () { return !S.pause && (monTour() || ['atelier', 'choix', 'vote', 'bilan', 'mutation'].indexOf(S.phase) >= 0); },
      fini: function (c, auDoigt) { vif = Q.allumer(c); if (X && X.fini) X.fini(c, auDoigt); }
    });
    // Le pavé où l'on crie. mode : 'essai', 'naitre', 'cri' ou 'echo'.
    function crieur(mode, o) {
      var duel = mode === 'cri' || mode === 'echo', bouille = Q.Bouille(), liens = duel ? null : Q.Liens('.cri-serre'), ruban = duel ? Q.Ruban() : null, dit = h('b.cri-dit', { role: 'status' }), pad = h('div.cri-pad', {}, bouille, dit), pose = null, change = 0, regard = [0, 0], g = moiJ().monstre, parle = '', envoye = null;
      if (sansMicro || !Micro.possible()) pad.classList.add('cri-doigt'), pad.appendChild(h('span.cri-axe.cri-h', { 'aria-hidden': 'true' }, 'aigu')), pad.appendChild(h('span.cri-axe.cri-b', { 'aria-hidden': 'true' }, 'grave')), !duel && pad.appendChild(h('span.cri-axe.cri-d', { 'aria-hidden': 'true' }, 'soufflé'));
      function ou(e) { var r = pad.getBoundingClientRect(); return [borne(1 - (e.clientY - r.top - 14) / (r.height - 28), 0, 1), borne((e.clientX - r.left) / r.width, 0, 1)]; }
      function consigne() { return envoye ? 'Envoyé !' : E.libre() ? 'Vas-y, crie. Le silence termine.' : E.actif() ? (auMicro() ? 'Lâche quand tu as fini' : 'Monte, descends, lâche') : auMicro() ? 'Garde le doigt posé et crie' : 'Dessine ton cri du doigt'; }
      Doigt.suivre(pad, { tenu: function () { return pose; }, pose: function (e) { if (S.pause || envoye || mode !== 'essai' && !monTour()) return; var p = ou(e); pose = e.pointerId; change = 0; Z.taire(); E.poser(p[0], p[1]); Effets.vibrer('touche'); }, bouge: function (e) { var p = ou(e); regard = [p[1] * 2 - 1, 1 - p[0] * 2]; E.bouger(p[0], p[1]); }, leve: function () { pose = null; E.lever(); } });
      pad.setAttribute('tabindex', '0'); pad.setAttribute('role', 'button'); pad.setAttribute('aria-label', 'Garde appuyé et crie'); pad.addEventListener('keydown', function (e) { if (e.key !== ' ' || e.repeat) return; e.preventDefault(); if (!envoye && (mode === 'essai' || monTour())) { change = 0; E.poser(0.5, 0); } }); pad.addEventListener('keyup', function (e) { if (e.key === ' ') { e.preventDefault(); E.lever(); } });
      var x = { el: h('div.cri-crieur' + (duel ? '.cri-duel' : ''), {}, o.titre ? h('h1', {}, o.titre) : null, o.sous || null, ruban, pad, liens),
        dire: function (t, ton) { parle = t; change = performance.now() + 2200; dit.className = 'cri-dit' + (ton ? ' cri-' + ton : ''); dit.textContent = t; },
        fini: function (c, auDoigt) { Effets.vibrer('bien'); if (o.fini) o.fini(c); if (mode === 'essai') return; envoye = c; dit.textContent = 'Envoyé !'; dit.className = 'cri-dit cri-bien'; jouer({ a: 'cri', c: V.coder(c), doigt: !!auDoigt }); },
        vivre: function () {
          var c = envoye || E.cri(), t = consigne(), f = E.force(), a; if (E.actif() && c) { a = performance.now(); if (a - (x.a || 0) > 70) { x.a = a; vif = Q.allumer(c); } } if (performance.now() > change && t !== parle) { parle = t; dit.textContent = t; dit.className = 'cri-dit' + (envoye ? ' cri-bien' : ''); } pad.classList.toggle('cri-ecoute', E.actif());
          bouille.peindre({ corps: duel && g ? Q.corpsDeGenes(g.genes) : Q.corpsDe(vif), couleur: couleur(), voix: E.actif() ? f : 0, ton: c && c.n ? borne((c.p[c.n - 1] - 24) / 20, -1, 1) : 0, regard: regard }); if (liens) liens.peindre(vif); if (ruban) ruban.peindre({ modele: decoder(S.duel ? S.duel.modele : null) || ruban.der, essai: c, couleur: couleur(), tete: E.actif() ? E.depuis() : null }); if (ruban && S.duel) ruban.der = decoder(S.duel.modele);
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
    function atelier() {
      var l = S.moi ? S.moi.monstres : [], prevu = S.moi && S.moi.prevu, x, dit = h('p.cri-serait', {}, l.length ? '' : 'Garde le doigt posé, fais un bruit : tout ce que tu fais change son corps.'), vieux = l.filter(function (m) { return m.id === prevu; })[0];
      var choix = l.length ? h('div.cri-anciens', {}, [null].concat(l).map(function (m) { return h('button', { type: 'button', 'aria-pressed': String(m ? prevu === m.id : !prevu), onclick: function () { Effets.vibrer('touche'); jouer({ a: 'prendre', m: m ? m.id : null }); } }, m ? D.portrait(m.genes, couleur()) : h('span.cri-neuf', {}, '+'), h('b', {}, m ? m.nom : 'Un nouveau'), h('small', {}, m ? soirees(m.soirees) : 'avec un nouveau bruit')); })) : null;
      if (vieux) x = { el: sorti(vieux) }; else if (fautMicro()) x = { el: boutonMicro() }; else { x = crieur('essai', { fini: function (c) { var k = CriaturasGenes.LIENS.filter(function (y) { return (vif[y.cle] || 0) > 0.45; }), g = G.naitre(c); dit.textContent = k.length ? liste(k.map(function (y, i) { return i ? y.bruit.toLowerCase() : y.bruit; })) + ' : ' + liste(k.map(function (y) { return y.corps; })) + '.' : 'Un bruit moyen, un corps moyen. Exagère !'; if (sonore()) Z.crier(g, c, null, { seul: true }); } }); }
      return { el: h('div.cri-atelier' + (l.length ? '.cri-avec' : ''), {}, h('h1', {}, l.length ? 'Qui sort ce soir ?' : 'Échauffe ta voix'), choix, vieux || fautMicro() ? null : dit, x.el, fautMicro() && !vieux ? null : pret(vieux ? 'Je sors ' + vieux.nom : 'Je suis prêt')), vivre: x.vivre, fini: x.fini, dire: x.dire };
    }
    // Un ancien ressort de sa boîte : ce qu'il a gardé de ses soirées, et son cri à réécouter avant de devoir le refaire.
    function sorti(m) {
      return h('div.cri-carte.cri-sorti', {}, D.portrait(m.genes, couleur(), '.cri-grand'), h('h2', {}, m.nom), h('p.cri-sous', {}, (m.combats ? m.gagnes + (m.gagnes > 1 ? ' duels gagnés sur ' : ' duel gagné sur ') + m.combats + '. ' : '') + (m.mutations.length ? 'Il a pris ' + m.mutations[m.mutations.length - 1] + '.' : '')), h('button.secondaire', { type: 'button', onclick: function () { var c = V.decoder(m.cri); if (!c || Son.refuse()) return; Son.ouvrir(true); setTimeout(function () { Z.crier(m.genes, c, m.cri, { seul: true }); }, 30); } }, '🔊 Son cri'));
    }
    function naissance() {
      var n = S.naissance, j = joueurDe(S, n.id), m = j && j.monstre, mien = n.id === moi.id; if (mien && n.etape === 'bruit' && !n.cri) return fautMicro() ? { el: h('div.cri-carte', {}, h('h1', {}, 'À toi !'), boutonMicro()) } : crieur('naitre', { titre: n.encore ? 'Recommence !' : 'Fais un bruit ridicule !' });
      if (n.etape === 'bruit') { var L = social() ? null : Q.Liens('.cri-serre'); return { el: h('div.cri-carte', {}, h('h1', {}, mien ? 'Tu n’as pas osé' : n.cri && !n.muet ? j.nom + ' fait son bruit' : n.muet ? j.nom + ' n’a pas osé' : 'Au tour ' + de(j.nom)), h('p.cri-sous', {}, n.muet ? 'En voici un au hasard.' : social() ? 'Regarde la télé.' : 'Regarde la boue bouger.'), L), vivre: L && function () { var d = sc && sc.direct(); L.peindre(d && d.c ? Q.allumer(tranche(d)) : null); } }; }
      if (!m) return simple('', '');
      return { el: h('div.cri-carte.cri-ne' + (mien ? '.cri-mienne' : ''), {}, social() || !sc ? D.portrait(m.genes, j.couleur, '.cri-grand') : null, h('h1', {}, m.nom), h('p.cri-sous', {}, n.etape === 'retour' ? 'De retour' + (m.soirees ? ', après ' + soirees(m.soirees) : '') + (m.mutation ? '. Il garde ' + m.mutation.texte + '.' : '.') : G.FAMILLES[m.genes.famille].dit.charAt(0).toUpperCase() + G.FAMILLES[m.genes.famille].dit.slice(1) + '.'), n.etape === 'eclot' ? pastilles(n) : null,
        mien ? n.garde ? h('p.cri-pret', {}, h('b', {}, '✓ Adopté !')) : h('div.cri-deux', {}, h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; jouer({ a: 'garder' }); } }, 'Je l’adore'), n.refaire ? h('button.secondaire', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; vif = {}; jouer({ a: 'refaire' }); } }, 'Un autre bruit') : null) : null) };
    }
    // Le cri qu'on entend en ce moment, coupé à l'instant présent.
    function tranche(d) { var k = Math.max(5, Math.min(d.c.n, Math.round(d.t / V.PAS))), s; if (d.t <= 0) return null; if (k >= d.c.n) return d.c; s = V.vide(k); ['p', 'e', 'v'].forEach(function (q) { s[q] = d.c[q].subarray(0, k); }); s.b = d.c.b.subarray(0, k * V.B); s.force = d.c.force; return s; }
    function tableau(court) { var l = S.joueurs.filter(function (j) { return j.monstre; }).sort(function (a, b) { return b.pos - a.pos; }); if (court && l.length > 5) { var i = l.map(function (j) { return j.id; }).indexOf(moi.id); l = l.filter(function (j, k) { return k < 3 || Math.abs(k - i) < 2; }); } return h('ol.cri-tableau', {}, l.map(function (j) { var r = S.resultat && S.resultat.lignes[j.id]; return h('li' + (j.id === moi.id ? '.cri-mien' : ''), {}, h('span', {}, j.place || ''), jetonJoueur(j), h('b', {}, j.monstre.nom), h('small', {}, r ? signe(r.gain) : ''), h('em', {}, kg(j.pos))); })); }
    function choix() {
      var c = S.choix, m = c.mien, mienne = c.qui.indexOf(moi.id) >= 0, autres = S.joueurs.filter(function (j) { return j.id !== moi.id && j.monstre; }), libres;
      if (!moiJ().monstre) return simple('Tu entres à la prochaine partie', 'Regarde-les se dévorer.');
      if (!mienne) return simple('Cette fois, tu te défends', 'Prépare ta voix : tu devras peut-être imiter un cri.', social() ? null : tableau(true));
      if (m) { var att = c.qui.filter(function (id) { return c.faits.indexOf(id) < 0; }); return { el: h('div.cri-carte', {}, portraitDe(m.cible), h('h1', {}, 'Tu attaques ' + beteDe(S, m.cible)), h('div.cri-mise', {}, carteDe(m.forme)), h('p.cri-sous', {}, att.length ? 'On attend ' + (att.length > 3 ? att.length + ' joueurs' : liste(att.map(function (id) { return nomDe(S, id); }))) + '.' : 'En piste !')) }; }
      libres = autres.filter(function (j) { return (c.visees[j.id] || 0) < c.limite; }); if (!libres.length) libres = autres; if (autres.length === 1) proie = autres[0].id; if (proie && !libres.some(function (j) { return j.id === proie; })) proie = null;
      if (!proie) return { el: h('div.cri-choix', {}, h('h1', {}, 'Qui veux-tu manger ?'), h('div.cri-proies' + (autres.length > 6 ? '.cri-trois' : ''), {}, autres.map(function (j) { var non = libres.indexOf(j) < 0; return h('button', { type: 'button', disabled: non, style: '--p:' + j.couleur, onclick: function () { proie = j.id; Effets.vibrer('touche'); revoir(); } }, D.portrait(j.monstre.genes, j.couleur), h('b', {}, j.monstre.nom), h('small', {}, non ? (S.joueurs.length >= 7 ? 'déjà visé' : 'déjà deux fois visé') : j.nom), h('em', {}, kg(j.pos))); }))) };
      return { el: h('div.cri-choix', {}, h('div.cri-cible', {}, portraitDe(proie), h('div', {}, h('h1', {}, 'Comment ?'), h('p.cri-sous', {}, 'Tu referas ton cri devant ' + beteDe(S, proie) + ', qui devra t’imiter.'))), h('div.cri-formes', {}, c.cartes.map(function (k) { var F = V.FORMES[k], e = enjeu(k); return h('div', {}, h('button.cri-forme', { type: 'button', onclick: function () { Effets.vibrer('bien'); Z.taire(); jouer({ a: 'choix', cible: proie, forme: k }); [].forEach.call(corps.querySelectorAll('button'), function (b) { b.disabled = true; }); } }, h('span.cri-ico', {}, F.icone), h('b', {}, F.nom), h('small', {}, F.dit), h('em', {}, fois(F.fois * (S.finale ? S.fois : 1))), h('i', {}, e[0] + ' à ' + e[1] + ' kg en jeu')), h('button.cri-ecouter', { type: 'button', 'aria-label': 'Écouter : ' + F.nom, onclick: function () { ecouter(k); } }, '🔊')); })), autres.length > 1 ? h('button.lien', { type: 'button', onclick: function () { proie = null; revoir(); } }, 'Changer de proie') : null) };
    }
    function enjeu(k) { var p = S.choix.part, f = V.FORMES[k].fois * (S.finale ? S.fois : 1), j = joueurDe(S, proie), m = Math.min(moiJ().pos, j ? j.pos : 100); return [Math.max(1, Math.round(Math.min(p[2], p[0] * f) * m)), Math.round(Math.min(p[2], p[1] * f) * m)]; }
    // Entendre son cri déformé avant de le choisir : une écoute demandée, donc permise même quand la télé est là.
    function ecouter(k) { var m = moiJ().monstre, c = m && V.decoder(m.cri); if (!c || Son.refuse()) return; Son.ouvrir(true); setTimeout(function () { Z.crier(m.genes, k === 'normal' ? c : V.deformer(c, k), null, { seul: true, echo: 0.1 }); }, 30); }
    function portraitDe(id, classe) { var j = joueurDe(S, id); return j && j.monstre ? D.portrait(j.monstre.genes, j.couleur, classe) : null; }
    function face() {
      var d = S.duel, c = cote(), R = Q.Ruban(), M = decoder(d.modele), attaque = c === 'a'; if (!c) return duelVu();
      if (c && fautMicro()) return { el: h('div.cri-carte', {}, h('h1', {}, attaque ? 'Tu attaques' : 'On t’attaque !'), boutonMicro()) };
      return { el: h('div.cri-carte.cri-face', {}, h('p.cri-qui', {}, attaque ? 'Tu attaques ' + beteDe(S, d.b) : beteDe(S, d.a) + ' t’attaque !'), h('h1', {}, attaque ? 'Écoute ton cri' : 'Écoute bien'), d.forme === 'normal' ? null : h('div.cri-mise', {}, carteDe(d.forme)), R, h('p.cri-sous', {}, attaque ? 'Dans un instant, refais-le le plus juste possible.' : 'Quand ce sera ton tour, imite-le.')), vivre: function () { var t = depuis() - FACE; R.peindre({ modele: M, tete: t > 0 && t < V.duree(M) ? t : null, essai: null }); } };
    }
    function duelVu() { var d = S.duel, t = d.tour; return { el: h('div.cri-carte', {}, social() || !sc ? h('div.cri-contre', {}, portraitDe(d.a), h('b', {}, 'contre'), portraitDe(d.b)) : null, h('h1', {}, S.phase === 'face' ? beteDe(S, d.a) + ' attaque ' + beteDe(S, d.b) : t ? nomDe(S, t) + (S.phase === 'cri' ? ' refait son cri' : ' l’imite') : 'Qui l’a mieux fait ?'), d.forme === 'normal' ? null : h('div.cri-mise', {}, carteDe(d.forme)), h('p.cri-sous', {}, S.phase === 'face' ? 'Écoute bien : tu voteras.' : cote() ? 'C’est au tour de l’autre.' : 'Ouvre les oreilles.')) }; }
    function crier() { var d = S.duel, c = cote(); if (monTour()) return fautMicro() ? { el: h('div.cri-carte', {}, h('h1', {}, 'À toi !'), boutonMicro()) } : crieur(ORGANE[c], { titre: c === 'a' ? 'Refais ton cri !' : 'Imite ' + beteDe(S, d.a) + ' !', sous: d.forme === 'normal' ? null : h('div.cri-mise', {}, carteDe(d.forme)) }); if (c && d.codes[moi.id] && d.tour === moi.id) return X && X.vivre ? null : simple('Envoyé !', ''); return duelVu(); }
    function voter() {
      var d = S.duel; if (d.jures.indexOf(moi.id) < 0) return d.jures.length ? simple('Le public vote', cote() ? 'Croise les doigts. S’ils en ont.' : '') : simple('L’Oreille réfléchit', 'Elle rend ses notes dans un instant.'); return { el: h('div.cri-choix', {}, h('h1', {}, 'Qui l’a mieux fait ?'), h('div.cri-votes', {}, [d.a, d.b].map(function (id, i) { return h('button', { type: 'button', style: '--p:' + (joueurDe(S, id) || {}).couleur, disabled: d.monVote !== null, 'aria-pressed': String(d.monVote === id), onclick: function (e) { Effets.vibrer('touche'); e.currentTarget.setAttribute('aria-pressed', 'true'); jouer({ a: 'vote', pour: id }); } }, portraitDe(id), h('b', {}, nomDe(S, id)), h('small', {}, i ? 'en second' : 'en premier')); })), h('p.cri-sous', {}, d.monVote === null ? 'L’oreille juste ramasse des miettes.' : 'Voté. La Grande Oreille réfléchit…')) };
    }
    // Les notes montent avec la télé, et le résultat ne tombe qu'au moment de la morsure.
    function verdict() {
      var d = S.duel, c = cote(), i = d.issue || {}, n = h('b.cri-note', {}, '0'), fin = h('p.cri-issue'), id = c ? moi.id : i.gagnant, r = c ? d.notes[moi.id] : null, autre = c ? d.notes[c === 'a' ? d.b : d.a] : null, dit = false, vu = -1, duo = [], juste = !c && d.monVote !== null && d.monVote === i.gagnant, m = (i.miettes || {})[moi.id];
      var t0 = c ? (i.gagnant === moi.id ? 'Tu manges ' + i.kilos + (i.kilos > 1 ? ' kilos !' : ' kilo !') : i.gagnant ? 'Tu perds ' + i.kilos + (i.kilos > 1 ? ' kilos' : ' kilo') : 'Égalité') : !i.gagnant ? 'Égalité : personne ne mange' : beteDe(S, i.gagnant) + ' mord !', t1 = c ? (autre ? nomDe(S, c === 'a' ? d.b : d.a) + ' : ' + autre.note : '') : !i.gagnant || d.monVote === null ? '' : juste ? 'Oreille juste : ' + signe(m || 0) + ' kg de miettes' : 'Tu avais voté pour l’autre';
      return { el: h('div.cri-carte.cri-verdict', {}, c ? [n, h('small', {}, 'sur 100'), barres(r, d.forme)] : social() || !sc ? [portraitDe(id || d.a, '.cri-grand')] : h('div.cri-duo', {}, [d.a, d.b].map(function (q, k) { var e = h('b.cri-note', {}, '0'); duo[k] = [e, d.notes[q].note]; return h('div', { style: '--c:' + (joueurDe(S, q) || {}).couleur }, h('small', {}, nomDe(S, q)), e); })), fin), vivre: function () { var t = sc && sc.pret() ? sc.temps() : depuis(), k; if (c) { k = Math.round(r.note * borne((t - 0.25) / (D.COUP - 0.45), 0, 1)); if (k !== vu) { vu = k; n.textContent = k; } } else duo.forEach(function (q) { q[0].textContent = Math.round(q[1] * borne((t - 0.25) / (D.COUP - 0.45), 0, 1)); }); if (!dit && t > D.COUP + (c ? 0 : 0.4)) { dit = true; remplir(fin, h('strong.' + (c ? i.gagnant === moi.id ? 'cri-bien' : i.gagnant ? 'cri-mal' : 'cri-egal' : 'cri-egal'), {}, t0), t1 ? h('span', {}, t1) : null); if (c) Effets.vibrer(i.gagnant === moi.id ? 'fin' : i.gagnant ? 'choc' : 'touche'); else if (juste) Effets.vibrer('bien'); } } };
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
    var ECRANS = { atelier: atelier, naissance: naissance, meute: function () { var l = S.meute || []; return simple(l.length > 1 ? 'Les autres arrivent' : beteDe(S, l[0]) + ' arrive', 'Tout le monde pèse cent kilos.'); }, choix: choix, face: face, cri: crier, echo: crier, vote: voter, verdict: verdict, bilan: bilan, mutation: mutation, fin: fin };
    function signature() {
      var p = S.phase, d = S.duel, n = S.naissance, c = S.choix, q = [p, S.cle, social()]; if (p === 'atelier') q.push(etatMicro(), jePret(), S.moi && S.moi.prevu, S.joueurs.map(function (j) { return j.pret ? 1 : 0; }).join('')); if (p === 'naissance' && n) q.push(n.etape, !!n.cri, n.garde, n.refaire, etatMicro()); if (p === 'choix' && c) q.push(proie, JSON.stringify([c.mien, c.faits, c.mien ? 0 : c.visees]));
      if (d) q.push(d.tour, d.monVote, etatMicro(), !!d.codes[moi.id]); if (p === 'bilan' || p === 'mutation') q.push(jePret(), JSON.stringify(S.offre), S.joueurs.map(function (j) { return j.pret ? 1 : 0; }).join('')); if (p === 'fin') q.push(JSON.stringify(S.classement)); return q.join('|');
    }
    function peindre() {
      var k = signature(), meme, y; if (k === cle) return; meme = !!cle && cle.indexOf(S.phase + '|' + S.cle + '|') === 0; if (meme && E.actif()) return; cle = k; y = ECRANS[S.phase] ? ECRANS[S.phase]() : simple('', ''); if (!y) return; E.annuler(); X = y; if (meme) X.el.classList.add('cri-meme'); el.classList.toggle('cri-tour', S.phase !== 'atelier' && (X.el.classList.contains('cri-crieur') || X.el.classList.contains('cri-mienne'))); var haut = meme ? corps.scrollTop : 0; remplir(corps, X.el); corps.scrollTop = haut;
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
    function monter() { var veut = !social(); if (veut && !sc) { sc = D.Scene({ moi: moi.id, bruit: function (q, d) { if (sonore()) Z.bruit(q, d); } }); zone.appendChild(sc.el); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('cri-social', !sc); el.classList.toggle('cri-vue', !!sc && ['atelier', 'choix', 'bilan', 'meute'].indexOf(S.phase) < 0); el.setAttribute('data-p', S.phase); }
    function etat() { document.body.setAttribute('data-etat', monTour() ? 'joue' : S.phase === 'choix' || S.phase === 'vote' ? 'joue' : S.duel ? 'regarde' : 'attend'); }
    function enTete() { var j = moiJ(), m = j.monstre, t = m ? m.nom : j.nom || moi.nom, p = m && ['naissance', 'atelier', 'meute'].indexOf(S.phase) < 0 ? kg(j.pos) + (j.place && S.joueurs.some(function (x) { return x.place > 1; }) ? ', ' + (j.place === 1 ? 'en tête' : j.place + 'e') : '') : ''; if (titre.vu !== t) { titre.vu = t; titre.textContent = t; } if (poids.vu !== p) { poids.vu = p; poids.textContent = p; } el.style.setProperty('--c', couleur()); }
    // À toi : le téléphone le dit dans la main, pour qui regarde la télé.
    function prevenir() { var k = monTour() ? S.cle : ''; if (k && k !== tourDit) Effets.vibrer('alerte'); tourDit = k; }
    function tourner() {
      if (!vivant) return; requestAnimationFrame(tourner); if (window.LAIP_essais) return; battre();
    }
    function battre() {
      if (document.hidden) return; if (!S.pause) E.pas(); else if (E.actif()) E.annuler(); if (X && X.vivre) X.vivre(); var r, b; if (sonore()) { if (muet(S)) Musique.silence(); dire_(S); }
      if (monTour() && !E.actif()) { r = Math.ceil(reste()); if (r !== secondes && r <= 3 && r > 0 && !S.pause) Effets.vibrer('touche'); secondes = r; } b = doublure(S); if (b && joue !== S.cle && sc) { joue = S.cle; sc.entier(b); if (sonore()) Z.crier(joueurDe(S, S.duel.tour).monstre.genes, V.decoder(b), b); }
    }
    requestAnimationFrame(tourner);
    el.addEventListener('touchmove', function (e) { if (e.cancelable && e.target.closest && e.target.closest('.cri-pad, .cri-zone')) e.preventDefault(); }, { passive: false });
    if (Reprise.dit.micro === false) Reprise.noter('micro'); Reprise.suivre(function () { return sansMicro ? [] : ['micro']; });
    return { el: el, scene: function () { return sc; }, battre: battre, ecoute: E,
      trame: function (t) { if (sc) sc.recevoir(t); },
      fin: function () { vivant = false; Reprise.suivre(null); E.annuler(); Z.taire(); if (sc) sc.fin(); if (Micro.flux || Micro.attend) Micro.fermer(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); },
      maj: function (s, l) {
        var neuf = s.phase + s.cle !== S.phase + S.cle; if (s.phase !== S.phase && s.phase === 'choix') proie = null; S = s; if (l) live = l; if (neuf) { arriveeA = performance.now(); if (s.phase === 'naissance') vif = {}; } monter(); if (sc) sc.charger(s); enTete(); peindre(); trinquer(); etat(); prevenir();
        if (s.phase === 'face' && s.duel && sonore()) { var a = joueurDe(s, s.duel.a); if (a && a.monstre) Z.preparer(a.monstre.genes, s.duel.modele); }
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, cle = null, vivant = true, X = null, joue = null, dire_ = Presentateur(), tic = 0, avant = 0, muteVue = -1;
    var zone = h('div.cri-zone-tv'), haut = h('div.cri-haut', { 'aria-live': 'polite' }), cote = h('div.cri-cote'), bas = h('div.cri-bas'), notes = h('div.cri-notes'), sc = D.Scene({ tele: true, bruit: Z.bruit }); zone.appendChild(sc.el);
    var el = h('div.tv.cri-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), sablier()), haut, cote, bas, notes);
    function pion(j) { return j ? jetonJoueur(j) : null; }
    function tableau(etiquette) { var l = S.joueurs.filter(function (j) { return j.monstre; }).sort(function (a, b) { return b.pos - a.pos; }); return h('ol.cri-tableau' + (l.length > 6 ? '.cri-dense' : ''), {}, l.map(function (j) { var x = etiquette(j) || ['', '']; return h('li', { style: '--c:' + j.couleur }, h('span', {}, j.place || ''), pion(j), h('b', {}, j.monstre.nom, h('small', {}, j.nom)), h('i.cri-' + (x[1] || 'rien'), {}, x[0]), h('em', {}, kg(j.pos))); })); }
    function verres() { return S.verres.length ? h('div.verres', {}, S.verres.map(function (v) { var j = joueurDe(S, v.id); return h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🤸'), h('div', {}, h('b', {}, (j ? j.nom : '?') + (v.boit ? ' boit ' + v.texte : ' : ' + v.texte)), h('small', {}, majuscule(v.motif)))); })) : null; }
    function majuscule(t) { return String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1); }
    function gros(t, sous) { return [h('h1', {}, t), sous ? h('p', {}, sous) : null]; }
    // Chaque moment : ce qui s'écrit en haut, à droite, en bas, et ce qui bouge.
    var MOMENTS = {
      atelier: function () { return { cote: [h('h1', {}, 'Fais un bruit ridicule.', h('br'), 'Il devient un monstre.'), Q.Liens(), h('p.cri-prets', {}, S.joueurs.filter(function (j) { return !j.bot; }).map(function (j) { return h('span.pion' + (j.pret ? '.cri-ok' : ''), { style: '--c:' + j.couleur }, j.emoji); })), h('p.cri-sous', {}, 'Échauffe ta voix sur ton téléphone, puis touche « prêt ».')] }; },
      naissance: function () {
        var n = S.naissance, j = joueurDe(S, n.id), m = j && j.monstre, L, c, l, i = -1; if (!j) return {}; if (n.etape === 'bruit') { L = Q.Liens('.cri-ligne'); return { haut: [h('div.cri-appel', {}, pion(j), gros(n.muet ? j.nom + ' n’a pas osé' : n.cri ? j.nom + ' fait son bruit' : n.encore ? j.nom + ', recommence !' : j.nom + ', fais un bruit ridicule !'))], bas: L, vivre: function () { var d = sc.direct(); L.peindre(d && d.c && d.t > 0 ? Q.allumer(tranche(d)) : null); } }; }
        c = decoder(n.cri); l = n.etape === 'eclot' ? [].slice.call(pastilles(n).children) : []; l.forEach(function (e) { e.style.display = 'none'; });
        return { bas: h('div.cri-nee', {}, h('h1', { style: '--c:' + j.couleur + ';visibility:hidden' }, m ? m.nom : ''), h('p', {}, n.etape === 'retour' ? 'Le monstre ' + de(j.nom) + ' est de retour' + (m && m.soirees ? ', après ' + soirees(m.soirees) : '') + (m && m.mutation ? '. Il garde ' + m.mutation.texte + '.' : '.') : m ? 'Le monstre ' + de(j.nom) + ' : ' + G.FAMILLES[m.genes.famille].dit + '.' : ''), l.length ? h('ul.cri-legende', {}, l) : null), vivre: function () { var t = sc.pret() ? sc.temps() : depuis(), k; if (t > D.NEE - 0.25 && i < 0) { i = 0; bas.querySelector('h1').style.visibility = ''; } k = Math.floor((t - D.CRI - (c ? V.duree(c) * 0.5 : 0.5)) / 0.5); while (i >= 0 && i < l.length && i <= k) { l[i].style.display = ''; l[i].classList.add('cri-pose'); Z.bruit('pop', { n: 1 }); i++; } } };
      },
      meute: function () { return { haut: gros(S.parole) }; },
      choix: function () { var c = S.choix, un = S.manche === 1; return { cote: [h('p.cri-manche', {}, S.finale ? (S.manche < S.total ? 'Avant-dernière manche' : 'Dernière manche') + ' : tout vaut ' + fois(S.fois) : 'Manche ' + S.manche + ' sur ' + S.total), h('h1', {}, 'Qui va manger qui ?'), un ? h('ol.cri-etapes', {}, h('li', {}, h('b', {}, 'Choisis ta proie'), ' sur ton téléphone.'), h('li', {}, h('b', {}, 'Refais ton cri'), ', le plus juste possible.'), h('li', {}, h('b', {}, 'Elle doit t’imiter.'), ' Le meilleur mord l’autre.')) : null, un && S.joueurs.length > 8 ? h('p.cri-prets', {}, S.joueurs.map(function (j) { return h('span.pion' + (c.qui.indexOf(j.id) < 0 || c.faits.indexOf(j.id) >= 0 ? '.cri-ok' : ''), { style: '--c:' + j.couleur }, j.emoji); })) : tableau(function (j) { return c.qui.indexOf(j.id) < 0 ? ['se défend', 'attend'] : c.faits.indexOf(j.id) >= 0 ? ['✓', 'ok'] : ['choisit…', 'cherche']; })] }; },
      face: function () { var d = S.duel, R = Q.Ruban(), M = decoder(d.modele), a = joueurDe(S, d.a); return { haut: h('div.cri-affiche', {}, h('b', { style: '--c:' + (a || {}).couleur }, beteDe(S, d.a)), h('span', {}, 'attaque'), h('b', { style: '--c:' + (joueurDe(S, d.b) || {}).couleur }, beteDe(S, d.b))), bas: [forme(d), R], vivre: function () { var t = (sc.pret() ? sc.temps() : depuis()) - FACE; R.peindre({ modele: M, essai: null, tete: t > 0 && t < V.duree(M) ? t : null }); } }; },
      cri: function () { return crier(); }, echo: function () { return crier(); },
      vote: function () { var d = S.duel, h1 = S.joueurs.filter(function (j) { return d.jures.indexOf(j.id) >= 0; }).length; return { haut: d.jures.length ? gros('Qui l’a mieux fait ?', h1 ? 'Votez : l’oreille juste ramasse des miettes.' : '') : gros('L’Oreille réfléchit'), notes: [plaque(d.a, null), plaque(d.b, null)] }; },
      verdict: verdict,
      bilan: function () { var r = S.resultat; return { cote: [h('p.cri-manche', {}, 'Manche ' + S.manche + ' sur ' + S.total), h('h1', {}, S.parole), tableau(function (j) { var x = r.lignes[j.id]; return x ? [signe(Math.round(x.gain)), x.gain > 0 ? 'plus' : x.gain < 0 ? 'moins' : 'zero'] : null; }), verres()] }; },
      mutation: function () { var L = S.mutations || [], t = h('div.cri-nee'); muteVue = -2; return { haut: gros('Chacun garde un morceau de sa proie'), bas: [t, verres()], vivre: function () { var i = sc.pret() ? sc.mute() : Math.min(L.length - 1, Math.floor(depuis() / 3)), m = L[i], j = m && joueurDe(S, m.id); if (i === muteVue) return; muteVue = i; remplir(t, m && j && j.monstre ? [h('h1', { style: '--c:' + j.couleur }, j.monstre.nom), h('p', {}, 'garde ' + m.texte + '.')] : h('p', {}, L.length ? 'Ils reviendront la prochaine fois, avec ce qu’ils ont pris.' : 'Personne n’a rien gardé ce soir.')); } }; },
      fin: function () { var C = S.classement || [], b = S.meilleur, j = b && joueurDe(S, b.id), dit = false; return { cote: [h('h1', {}, S.parole), h('ol.cri-tableau.cri-final' + (C.length > 5 ? '.cri-dense' : ''), {}, C.map(function (c) { return h('li', { style: '--c:' + c.couleur }, h('span', {}, c.place), h('span.pion', {}, c.emoji), h('b', {}, beteDe(S, c.id), h('small', {}, c.lecon.indexOf(beteDe(S, c.id)) === 0 ? majuscule(c.lecon.slice(beteDe(S, c.id).length + 1)) : majuscule(c.lecon))), h('i'), h('em', {}, kg(c.pos))); })), j && b.note >= 40 ? h('p.cri-sous.cri-cri', {}, '🏆 Le cri de la soirée : ' + j.nom + ', ' + b.note + ' sur 100.') : null], vivre: function () { var g; if (dit || !b || depuis() < 4.2 || depuis() > 12) return; dit = true; g = joueurDe(S, b.id); if (g && g.monstre) Z.crier(g.monstre.genes, V.decoder(b.code), b.code); } }; }
    };
    function forme(d) { var F = V.FORMES[d.forme]; return h('div.cri-forme-tv', {}, h('span.cri-ico', {}, F.icone), h('div', {}, h('b', {}, F.nom), h('small', {}, F.dit)), d.fois > 1 ? h('em', {}, fois(d.fois)) : null); }
    function tranche(d) { var k = Math.max(5, Math.min(d.c.n, Math.round(d.t / V.PAS))), s; if (k >= d.c.n) return d.c; s = V.vide(k); ['p', 'e', 'v'].forEach(function (q) { s[q] = d.c[q].subarray(0, k); }); s.b = d.c.b.subarray(0, k * V.B); s.force = d.c.force; return s; }
    function crier() {
      var d = S.duel, j = joueurDe(S, d.tour), a = S.phase === 'cri', R = Q.Ruban(), M = decoder(d.modele); if (!j) return {};
      return { haut: h('div.cri-appel', {}, pion(j), gros(a ? j.nom + ', refais ton cri !' : j.nom + ', imite-le !')), bas: [forme(d), R], vivre: function () { var v = sc.direct(), c = v && v.id === d.tour && v.c; R.peindre({ modele: M, essai: c || null, couleur: j.couleur, tete: c && v.t > 0 && v.t < V.duree(c) + 0.1 ? v.t : null }); } };
    }
    function plaque(id, r) { var j = joueurDe(S, id), n = h('b.cri-note', {}, r ? '0' : '?'), k = h('strong'); var e = h('div.cri-plaque', { style: '--c:' + (j || {}).couleur }, h('p', {}, pion(j), h('span', {}, j ? j.nom : '?')), n, r ? barres(r, S.duel.forme) : null, k); e.n = n; e.k = k; return e; }
    function verdict() {
      var d = S.duel, i = d.issue || {}, P = [plaque(d.a, d.notes[d.a]), plaque(d.b, d.notes[d.b])], vu = [-1, -1], fait = 0, V_ = d.voix || {}, justes = (i.justes || []).map(function (id) { return nomDe(S, id); });
      return { notes: P, vivre: function () {
        var t = sc.pret() ? sc.temps() : depuis(), u = borne((t - 0.25) / (D.COUP - 0.45), 0, 1), k; [d.a, d.b].forEach(function (id, q) { k = Math.round(d.notes[id].note * u); if (k !== vu[q]) { vu[q] = k; P[q].n.textContent = k; if (t < D.COUP) Z.note(k); } });
        if (!fait && t > D.COUP - 0.12) { fait = 1; Z.noteFinie(!!i.gagnant); [d.a, d.b].forEach(function (id, q) { P[q].classList.add(!i.gagnant ? 'cri-pareil' : i.gagnant === id ? 'cri-gagne' : 'cri-perd'); }); if (i.public) remplir(haut, h('p.cri-sous', {}, 'Trop serré pour l’Oreille : le public a tranché.')); }
        if (fait === 1 && t > D.CHOC) { fait = 2; if (i.gagnant) [d.a, d.b].forEach(function (id, q) { P[q].k.textContent = (i.gagnant === id ? '+' : '−') + i.kilos + ' kg'; }); if (justes.length) remplir(haut, h('p.cri-sous', {}, 'Oreille juste, des miettes pour ' + (justes.length > 4 ? justes.length + ' votants' : liste(justes)) + '.')); else if (!i.gagnant) remplir(haut, gros('Égalité', 'Chacun garde ses kilos.')); }
      } };
    }
    function signature() { var p = S.phase, q = [p, S.cle]; if (p === 'atelier') q.push(S.joueurs.map(function (j) { return j.pret ? 1 : 0; }).join('')); if (p === 'choix' && S.choix) q.push(S.choix.faits.join()); if (p === 'naissance' && S.naissance) q.push(S.naissance.etape); if (p === 'bilan' || p === 'mutation') q.push(JSON.stringify(S.verres)); if (p === 'fin') q.push(JSON.stringify(S.classement)); return q.join('|'); }
    function peindre() {
      var k = signature(), meme; if (k === cle) return; meme = !!cle && cle.indexOf(S.phase + '|' + S.cle) === 0; cle = k; X = MOMENTS[S.phase] ? MOMENTS[S.phase]() : {}; [[haut, 'haut'], [cote, 'cote'], [bas, 'bas'], [notes, 'notes']].forEach(function (q) { var v = X[q[1]]; q[0].classList.toggle('cri-vide', !v); q[0].classList.toggle('cri-meme', meme); remplir(q[0], v || null); }); cote.classList.toggle('cri-foule', S.joueurs.length > 8); el.setAttribute('data-p', S.phase);
    }
    function battre() {
      if (document.hidden) return; var b = doublure(S); if (muet(S)) Musique.silence(); if (S.pause) return; if (X && X.vivre) X.vivre(); dire_(S);
      if (b && joue !== S.cle) { joue = S.cle; sc.entier(b); Z.crier(joueurDe(S, S.duel.tour).monstre.genes, V.decoder(b), b); }
    }
    // Trente fois par seconde suffisent à ce qui n'est pas la 3D.
    function tourner(t) { if (!vivant) return; requestAnimationFrame(tourner); if (window.LAIP_essais || t - avant < 30) return; avant = t; battre(); }
    requestAnimationFrame(tourner); tic = setInterval(function () { if (muet(S)) Musique.silence(); }, 400);
    return { el: el, scene: sc, battre: battre, trame: function (t) { sc.recevoir(t); }, fin: function () { vivant = false; clearInterval(tic); sc.fin(); Z.taire(); },
      maj: function (s) {
        var neuf = s.phase + s.cle !== S.phase + S.cle; S = s; sc.charger(s); peindre(); if (!neuf) return; if (s.phase === 'cri' || s.phase === 'echo') { if (!doublure(s)) Z.gong(); } else if (s.phase === 'choix' || s.phase === 'bilan') Z.page();
        var a = s.phase === 'face' && s.duel ? joueurDe(s, s.duel.a) : null; if (a && a.monstre) setTimeout(function () { Z.preparer(a.monstre.genes, s.duel.modele); }, 60);
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi) {
    var j = joueurDe(s, moi.id), l = s.moi ? s.moi.monstres : []; return h('div.cri-attente', {}, h('p', {}, 'Fais un bruit ridicule au micro : il devient ton monstre. Grave, il est lourd. Aigu, il a des ailes. Long, il a plein de pattes. Puis refais son cri pour dévorer les autres.'),
      l.length ? [h('h2', {}, 'Ton bestiaire'), bestiaire(l.map(function (m) { return Object.assign({ couleur: j ? j.couleur : moi.couleur }, m); })), h('p.note', {}, 'Tu pourras en ressortir un, ou en faire naître un nouveau. Tu en gardes six.')] : null);
  }
  return { icone: '🐸', depart: 'Ouvrir l’arène', duree: 'Longueur de la soirée', trinque: 'À chaque manche, qui perd le plus de kilos trinque, s’il en perd au moins cinq et s’il est seul dans ce cas. À la fin, à trois et plus, le plus lourd offre une pénalité.', signature: function (s) { return [s.moi && s.moi.monstres.map(function (m) { return m.id + m.soirees; }), s.joueurs.map(function (j) { return j.victoires + j.couleur; })]; }, etiquette: function (j, s) { return (j.bot ? 'monstre IA' : j.victoires ? j.victoires + (j.victoires > 1 ? ' arènes dominées' : ' arène dominée') : 'première arène') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
