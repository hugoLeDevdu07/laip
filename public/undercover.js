// Undercover, côté écrans. Le mot secret ne vient que sur le téléphone de son joueur, et ne s'affiche que tant que le doigt reste posé dessus.
var Modules = window.Modules || {};
Modules.undercover = (function () {
  var ROLES = { civil: ['🥂', 'civil', 'un civil'], imposteur: ['👹', 'imposteur', 'un imposteur'], white: ['🎩', 'Mr. White', 'Mr. White'] };
  function trouver(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function nom(s, id) { var j = trouver(s, id); return j ? j.nom : '?'; }
  function points(n) { return n + ' point' + (n > 1 ? 's' : ''); }
  function alaTable(s) { return s.ordre.map(function (id) { return trouver(s, id); }).filter(function (j) { return j && j.joue; }); }
  function infiltres(r) { return (r.imposteurs > 1 ? r.imposteurs + ' imposteurs' : 'Un imposteur') + (r.whites > 1 ? ' et ' + r.whites + ' Mr. White' : r.whites ? ' et Mr. White' : ''); }
  function glisses(r) { return (r.imposteurs > 1 ? 'Des imposteurs' : 'Un imposteur') + (r.whites > 1 ? ' et des Mr. White' : r.whites ? ' et Mr. White' : '') + ' parmi vous'; }
  function galerie(s, combien) { // tous les dessins, un cadre par joueur
    return h('div.uc-galerie', {}, alaTable(s).map(function (j) { return h('div.uc-cadre' + (j.vivant ? '' : '.parti') + (s.cibles && s.cibles.indexOf(j.id) >= 0 ? '.vise' : ''), {}, h('span.uc-feuilles', {}, j.indices.length ? j.indices.map(vignette) : null), h('span.uc-signe', {}, jetonJoueur(j, '.uc-petit'), h('b', {}, j.nom), j.role ? carteRole(j.role) : combien && j.aVote ? ' 🗳️' : null)); }));
  }
  function vignette(i) { return i.dessin.length ? toile(i.dessin, 300) : h('span.uc-blanche', {}, 'feuille blanche'); }
  function indice(i) { return i.texte ? '« ' + i.texte + ' »' : i.dit ? 'à voix haute' : 'est resté muet'; }
  function indices(j, combien) { var l = combien ? j.indices.slice(-combien) : j.indices; return l.length ? h('span.uc-dits', {}, l.map(function (i) { return i.dessin ? h('span.uc-vignette', {}, vignette(i)) : h('span.uc-dit' + (i.texte ? '' : '.uc-oral'), {}, indice(i)); })) : null; }
  function caprice(s) { return s.caprice ? h('p.uc-caprice', {}, h('small', {}, s.verifie ? 'La Bête exige, et elle vérifie' : 'Caprice de la Bête'), h('b', {}, s.caprice)) : null; }
  function avant(s) { return ['indice', 'dessin', 'expo'].indexOf(s.phase) >= 0 && s.avantVote > 1 && s.tour <= s.avantVote ? h('p.note.centre', {}, 'Tour ' + s.tour + ' sur ' + s.avantVote + ' avant le vote') : null; }
  function carteRole(role) { return h('span.uc-role.r-' + role, {}, ROLES[role][0] + ' ' + ROLES[role][1]); }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = trouver(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit' : j.nom), h('span', {}, v.texte))) : null; })) : null; }
  function votes(s) {
    var l = {}; Object.keys(s.detail || {}).forEach(function (v) { (l[s.detail[v]] = l[s.detail[v]] || []).push(s.joueurs.filter(function (j) { return String(j.id) === v; })[0]); });
    var c = Object.keys(l).sort(function (a, b) { return l[b].length - l[a].length; });
    return c.length ? h('ul.uc-votes', {}, c.map(function (id) { var j = s.joueurs.filter(function (x) { return String(x.id) === id; })[0]; return j ? h('li', {}, jetonJoueur(j), h('b', {}, j.nom), h('span', {}, l[id].map(function (v) { return v ? jetonJoueur(v, '.uc-petit') : null; }))) : null; })) : h('p.attente', {}, 'Personne n’a voté.');
  }
  function mots(s) { var r = s.resultat; return h('div.uc-mots', {}, h('div.r-civil', {}, h('small', {}, 'Le mot des civils'), h('b', {}, r.mots.civil)), h('div.r-imposteur', {}, h('small', {}, 'Le mot des imposteurs'), h('b', {}, r.mots.imposteur))); }
  function bilan(s) {
    var L = s.resultat.lignes; return h('ul.resultats.uc-bilan', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[b.id].points - L[a.id].points; }).map(function (j) { var l = L[j.id]; return h('li' + (l.ok ? '.gagne' : '.perd') + (s.moi && j.id === s.moi.id ? '.toi' : ''), {}, h('span.badge', {}, ROLES[l.role][0]), jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.gain' + (l.points ? '.plus' : ''), {}, '+' + l.points)); }));
  }
  function podium(s) {
    return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('b', {}, points(c.pos))); })),
      s.prix && s.prix.length ? h('ul.uc-prix', {}, s.prix.map(function (p) { var j = trouver(s, p.id); return j ? h('li', {}, h('span', {}, p.icone), h('span', {}, h('b', {}, j.nom), ', ' + p.texte)) : null; })) : null);
  }
  function survie(s) { return (s.roles.imposteurs > 1 ? 'S’il reste un imposteur après ' : 'Si l’imposteur survit à ') + s.limite + ' votes, ' + (s.roles.imposteurs > 1 ? 'ils ont gagné.' : 'il a gagné.'); }
  function regles(s) {
    return h('ul.uc-regles', {}, [['🥂', 'Les civils ont tous le même mot.'], ['👹', s.roles.imposteurs > 1 ? 'Les imposteurs ont un mot voisin, le même pour tous. Ils ne le savent pas.' : 'L’imposteur a un mot voisin. Il ne le sait pas.'], s.roles.whites > 1 ? ['🎩', 'Les Mr. White n’ont pas de mot, et le savent. Démasqués, ils peuvent encore gagner en devinant celui des civils.'] : s.roles.whites ? ['🎩', 'Mr. White n’a pas de mot, et le sait. Démasqué, il peut encore gagner en devinant celui des civils.'] : ['🗳️', (s.table.indices === 'dessin' ? 'Un dessin chacun' : 'Un indice chacun') + ', puis un vote. Les civils gagnent quand il n’y a plus d’imposteur.']].concat(s.limite ? [['⏳', survie(s)]] : []).map(function (x) { return h('li', {}, h('span', {}, x[0]), h('span', {}, x[1])); }));
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var garde = null, planche = null, epaule = h('div.uc-epaule'), compte = h('p.attente'), moi = outils.moi, S = s0, cle = null, vues = {}, plein = null, tourVu = null;
    var titre = h('div.uc-titre'), corps = h('div.corps'), etat = h('p.etat-jeu'), secret = h('div'), motVu = null;
    var el = h('main.jeu-tel.uc-tel', {}, h('header.barre', {}, titre, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), etat, corps, secret);
    function envoyer(v) { return agir({ type: 'jeu', v: v }); }

    // Le mot reste caché : il n'est même pas dans la page tant qu'on n'appuie pas.
    function carteSecrete(s) {
      var k = !s.moi || !s.moi.vivant || ['mots', 'indice', 'dessin', 'expo', 'debat', 'vote'].indexOf(s.phase) < 0 ? null : s.manche + '/' + s.moi.mot + s.moi.white; if (k === motVu) return; motVu = k; if (!k) return remplir(secret);
      var dedans = h('span.uc-face'), b = h('button.uc-secret', { type: 'button', 'aria-label': 'Maintenir pour voir ton mot' }, dedans);
      function cacher() { b.classList.remove('ouvert'); remplir(dedans, h('b', {}, 'Maintiens pour voir ton mot'), h('small', {}, 'Cache l’écran avec ta main')); }
      function montrer(e) { if (e && e.preventDefault) e.preventDefault(); b.classList.add('ouvert'); if (s.moi.white) remplir(dedans, h('b', {}, '🎩 Tu es Mr. White'), h('small', {}, 'Pas de mot pour toi. Tu connais seulement le thème : ' + s.moi.theme + '. Écoute, et fais semblant.')); else remplir(dedans, h('b.uc-mot', {}, s.moi.mot)); }
      if (window.PointerEvent) { b.addEventListener('pointerdown', montrer); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (x) { b.addEventListener(x, cacher); }); } else { b.addEventListener('touchstart', montrer); b.addEventListener('touchend', cacher); b.addEventListener('mousedown', montrer); b.addEventListener('mouseup', cacher); }
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); }); b.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') montrer(e); }); b.addEventListener('keyup', cacher); b.addEventListener('blur', cacher);
      cacher(); remplir(secret, b);
    }
    function pret(texte, attente) { var j = trouver(S, moi.id); return j && j.pret ? h('p.attente', {}, attente || 'On attend les autres.') : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; agir({ type: 'pret' }); } }, texte); }
    function champ(quoi, placeholder, bouton) {
      var refus = h('p.uc-refus', { role: 'alert' }), c = h('input', { maxlength: 40, placeholder: placeholder, autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'send', 'aria-label': placeholder });
      return h('form.uc-champ', { onsubmit: function (e) { e.preventDefault(); if (!c.value.trim()) return; var v = {}; v[quoi] = c.value; remplir(refus); api('/api/action', { type: 'jeu', v: v }).catch(function (x) { if (x.code) { remplir(refus, x.message); Effets.vibrer('rate'); c.focus(); } else dire('Le PC ne répond plus. Vérifie le Wi-Fi.'); }); } }, c, refus, h('button.principal', {}, bouton));
    }
    function tablee(s, avecEtat) { return h('ul.uc-liste', {}, alaTable(s).map(function (j) { return h('li' + (j.vivant ? '' : '.parti') + (s.parleur === j.id ? '.parle' : ''), {}, jetonJoueur(j), h('div', {}, h('b', {}, j.nom), j.role ? carteRole(j.role) : null, indices(j) || (avecEtat && s.parleur === j.id ? h('span.uc-dit.uc-oral', {}, 'cherche ses mots…') : null))); })); }

    // Tout le monde dessine en même temps. Le dessin part tout seul juste avant la fin, même inachevé.
    function dessiner(s, m) {
      var r = s.regle || {}, plus = h('p.note.centre', {}), refus = h('p.uc-refus', { role: 'alert' }), envoye = false, fini = h('button.principal', { type: 'button', onclick: function () { rendre(); } }, 'J’ai fini');
      var f = feuilleDessin({ max: r.traits, points: 1580, encre: r.encre, aveugle: r.aveugle, miroir: r.miroir, change: function (n, plein) { plus.textContent = r.traits && plein ? 'Plus de trait. ↶ pour en refaire un.' : r.aveugle ? 'Tu verras ton dessin après l’avoir envoyé.' : ''; } });
      function rendre() { var t = f.traits(); if (envoye || !t.length) return; envoye = true; fini.disabled = true; f.fermer(); api('/api/action', { type: 'jeu', v: { dessin: t } }).catch(function (x) { envoye = false; fini.disabled = false; f.fermer(false); remplir(refus, x.code ? x.message : 'Le PC ne répond plus. Vérifie le Wi-Fi.'); }); }
      planche = { rendre: rendre };
      return h('div.uc-dessin', {}, avant(s), caprice(s) || (m.white ? null : h('p.centre', {}, 'Dessine ce que ton mot t’évoque. Ni lettres ni chiffres.')), m.white ? epaule : null, f.el, plus, refus, fini);
    }
    function suivreDessin(s) {
      clearTimeout(garde); var m = s.moi || {}; if (s.phase !== 'dessin') { planche = null; return; }
      if (s.rendus) compte.textContent = s.rendus[0] + ' sur ' + s.rendus[1] + ' ont fini';
      if (planche && !m.dessin && !s.pause) garde = setTimeout(function () { if (planche) planche.rendre(); }, Math.max(200, s.reste - 1500));
      if (m.epaule && epaule.n !== s.cle + '/' + m.epaule.length) { epaule.n = s.cle + '/' + m.epaule.length; remplir(epaule, m.epaule.length ? null : h('p.note.centre', {}, 'Pas de mot pour toi. Attends un peu : les dessins finis s’affichent ici, pour toi seul.'), h('span.uc-copies', {}, m.epaule.map(function (t) { return h('span.uc-vignette', {}, toile(t, 200)); }))); }
    }

    function contenu(s) {
      var m = s.moi || {}, dessine = s.table.indices === 'dessin', ecrit = s.table.indices === 'ecrit';
      if (s.phase === 'fin') return [podium(s), s.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')];
      if (!m.joue && s.phase !== 'bilan') return [h('h2.question', {}, 'Tu entres à la prochaine manche'), tablee(s, true)];
      switch (s.phase) {
        case 'mots': return [h('h1', {}, s.manche === 1 ? glisses(s.roles) : 'Nouveaux mots, nouveaux rôles'), s.manche === 1 ? regles(s) : null, h('p.centre', {}, h('b', {}, infiltres(s.roles) + '.')), h('p.attente', {}, 'Regarde ton mot en bas de l’écran, sans le montrer.'), pret('J’ai retenu mon mot')];
        case 'indice':
          if (s.parleur === moi.id) return [h('h1', {}, 'À toi !'), avant(s), caprice(s) || h('p.centre', {}, m.white ? 'Donne un indice qui pourrait coller au mot des autres.' : 'Donne un indice sur ton mot. Ni trop clair, ni trop flou.'), ecrit ? champ('indice', 'Ton indice', 'Envoyer') : h('button.principal.uc-dire', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; envoyer({ dit: true }); } }, h('b', {}, 'C’est dit'), h('small', {}, 'Dis ton indice à voix haute, puis touche ici'))];
          return [h('h2.question', {}, nom(s, s.parleur) + (ecrit ? ' écrit son indice' : ' donne son indice')), avant(s), caprice(s), tablee(s, true)];
        case 'dessin':
          if (m.vivant && !m.dessin) return dessiner(s, m);
          return [h('h2.question', {}, m.dessin ? 'Ton dessin est parti' : 'Ils dessinent'), avant(s), caprice(s), m.dessin ? h('div.uc-mien', {}, toile(m.dessin, 400)) : null, compte];
        case 'expo': var a = trouver(s, s.parleur), d = a && a.indices[a.indices.length - 1]; return [h('h2.question', {}, a && a.id === moi.id ? 'Ton dessin' : 'Le dessin de ' + nom(s, s.parleur)), avant(s), d ? h('div.uc-mien.uc-montre', {}, vignette(d)) : null];
        case 'debat': return [h('h1', {}, dessine ? 'Quel dessin sonne faux ?' : 'Qui sonne faux ?'), h('p.centre', {}, m.vivant ? 'Accusez, défendez-vous, mais ne dites jamais votre mot.' : 'Tu es éliminé : écoute, sans rien souffler.'), dessine ? galerie(s) : tablee(s), m.vivant ? pret('Prêt à voter') : null];
        case 'vote': return scrutin(s, m);
        case 'depart': var j = trouver(s, s.part); return [j ? h('div.uc-depart.r-' + j.role, {}, h('span.pion.grand', { style: '--c:' + j.couleur }, j.emoji), h('h1', {}, j.id === moi.id ? 'Tu quittes la table' : j.nom + ' quitte la table'), h('p.uc-revele', {}, 'C’était ' + ROLES[j.role][2])) : h('div.uc-depart', {}, h('h1', {}, s.parole), h('p', {}, s.blancs >= 2 ? '' : 'Encore un vote sans départ, et les imposteurs gagnent.')), votes(s), j && j.id === moi.id && j.role !== 'white' ? h('p.attente', {}, 'Tu peux encore marquer : à chaque vote, parie sur le prochain départ.') : null];
        case 'devine': return s.part === moi.id ? [h('h1', {}, 'Quel était leur mot ?'), h('p.centre', {}, 'Un seul essai. Si tu trouves, les imposteurs gagnent la manche.'), champ('devine', 'Le mot des civils', 'C’est ça')] : [h('div.centre.icone-geante', {}, '🎩'), h('h1', {}, nom(s, s.part) + ' cherche votre mot'), h('p.centre', {}, 'Une bonne réponse, et les imposteurs gagnent. Aucun visage ne doit bouger.')];
        case 'bilan': var r = s.resultat; return [h('p.categorie', {}, 'Manche ' + s.manche + ' sur ' + s.total), h('h1', {}, r.titre), h('p.centre', {}, r.raison + '.'), mots(s), bilan(s), dessine ? galerie(s) : null, r.remarque ? h('p.uc-remarque', {}, '« ' + r.remarque + ' »') : null, pret(s.manche >= s.total ? 'Voir le classement' : 'Manche suivante')];
      }
      return null;
    }
    function scrutin(s, m) {
      var l = s.joueurs.filter(function (j) { return j.vivant && j.id !== moi.id && (!s.cibles || s.cibles.indexOf(j.id) >= 0); }), fantome = !m.vivant;
      return [h('h1', {}, fantome ? 'Qui va partir ?' : s.cibles ? 'Égalité, on revote' : 'Qui n’est pas des nôtres ?'), h('p.centre', {}, fantome ? s.cibles ? 'Ton pari est pris.' : 'Bien deviné : ' + points(s.gains.fantome) + '.' : 'Tu peux changer d’avis tant que tout le monde n’a pas voté.'), h('div.uc-scrutin', { role: 'group' }, l.map(function (j) { return h('button.uc-choix' + (m.vote === j.id ? '.pris' : ''), { type: 'button', 'aria-pressed': String(m.vote === j.id), disabled: fantome && !!s.cibles, onclick: function () { envoyer({ vote: j.id }); } }, jetonJoueur(j), h('span', {}, h('b', {}, j.nom), indices(j))); })), l.length ? null : h('p.attente', {}, 'Le vote se joue entre toi et les autres. Croise les doigts.')];
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer(s) {
      var v = s.phase === 'bilan' && s.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return;
      function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1) + (v.serie > 1 ? '. Pénalité ×' + v.serie : '')), v.boit ? h('p', {}, v.compte + ' sur ' + s.plafond + ' au plus par partie') : null,
        h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function menu() {
      var hote = S.hote === moi.id;
      outils.feuille('La partie', h('div', {}, regles(S), h('p.note', {}, 'Points : ' + S.gains.civils + ' par civil si les civils gagnent, ' + S.gains.infiltres + ' par imposteur' + (S.roles.whites ? ', Mr. White compris,' : '') + ' sinon. En plus, 1 par accusation juste pour un civil, 1 par vote traversé pour un imposteur, 1 par départ deviné pour un éliminé.'), hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    function situer(s) {
      var m = s.moi || {}, e = 'regarde', t = 'Regarde'; if (s.pause) { e = 'attend'; t = 'Pause'; }
      else if (s.phase === 'bilan') { var l = s.resultat.lignes[moi.id]; if (l) { e = l.ok ? 'gagne' : 'perd'; t = (l.ok ? 'Gagné' : 'Perdu') + ', +' + points(l.points); } }
      else if (s.phase === 'mots') { e = 'joue'; t = 'Regarde ton mot'; } else if (s.phase === 'indice') { e = s.parleur === moi.id ? 'joue' : 'attend'; t = s.parleur === moi.id ? 'À toi de parler' : 'Écoute bien'; }
      else if (s.phase === 'dessin') { e = m.vivant && !m.dessin ? 'joue' : 'attend'; t = !m.vivant ? 'Regarde' : m.dessin ? 'Dessin envoyé' : 'Dessine'; } else if (s.phase === 'expo') t = 'Regarde bien';
      else if (s.phase === 'vote') { e = m.vote === null || m.vote === undefined ? 'joue' : 'attend'; t = !m.vivant ? 'Tu paries' : e === 'joue' ? 'Vote' : 'A voté'; } else if (s.phase === 'debat') { e = m.vivant ? 'joue' : 'regarde'; t = m.vivant ? 'Débattez' : 'Éliminé'; } else if (s.phase === 'depart' || s.phase === 'devine') { e = 'white'; t = s.phase === 'devine' && s.part === moi.id ? 'Dernière chance' : 'Verdict'; }
      document.body.setAttribute('data-etat', e); etat.textContent = t; etat.style.display = s.phase === 'fin' ? 'none' : '';
    }
    return { el: el, fin: function () { clearTimeout(garde); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); },
      maj: function (s) {
        S = s; var j = trouver(s, moi.id), v = (s.moi || {}).vote;
        remplir(titre, h('b', {}, s.phase === 'fin' ? 'Undercover' : 'Manche ' + s.manche + ' sur ' + s.total), h('small', {}, j ? points(j.pos) + (j.fois > 1 ? ', pénalités ×' + j.fois : '') : ''));
        // Pendant qu'on écrit, rien ne bouge à l'écran, même si un autre joueur agit.
        var k = (s.phase === 'dessin' ? [s.phase, s.cle, !!(s.moi && s.moi.dessin), !!(s.moi && s.moi.vivant)] : [s.phase, s.cle, v, j && j.pret, s.hote, ['bilan', 'fin'].indexOf(s.phase) >= 0 ? 0 : s.joueurs.length]).join() + (s.phase === 'fin' ? JSON.stringify(s.classement) : '');
        if (k !== cle) { var neuf = !cle || cle.split(',')[1] !== String(s.cle); cle = k; remplir(corps, contenu(s)); if (neuf) window.scrollTo(0, 0); }
        suivreDessin(s);
        if ((s.phase === 'indice' && s.parleur === moi.id || s.phase === 'dessin' && planche) && tourVu !== s.cle) { tourVu = s.cle; Effets.vibrer('alerte'); }
        el.classList.toggle('uc-main', s.phase === 'dessin'); carteSecrete(s); situer(s); trinquer(s);
      } };
  }

  // ---------- télé ----------
  // Une grande table vue de dessus, la Bête au milieu qui suit des yeux celui qui parle.
  function tele(s0, live) {
    var cle = null, places = null, sieges = {}, salle = h('div.uc-salle'), bete = h('div.uc-bete.bete-plateau', { svg: dessinerBete(live.bete) }), milieu = h('div.uc-milieu'), voile = h('div.zone'), dit = h('p.dit');
    var el = h('div.tv.uc-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), dit, sablier()), h('div.uc-table'), salle, bete, milieu, voile);
    // Les places sont réparties à intervalles réguliers sur le bord d'un rectangle : à douze, chacun garde de quoi lire son nom et ses indices.
    function place(i, n) { var L = 78, H = 60, haut = L, cote = H * 9 / 16, tour = 2 * (haut + cote), d = (tour * (i + 0.5) / n + (n < 5 ? 0 : haut * 0)) % tour; if (d < haut) return [50 - L / 2 + d, 18]; d -= haut; if (d < cote) return [50 + L / 2, 18 + d * 16 / 9]; d -= cote; if (d < haut) return [50 + L / 2 - d, 18 + H]; d -= haut; return [50 - L / 2, 18 + H - d * 16 / 9]; }
    function asseoir(s) {
      var l = alaTable(s), ids = l.map(function (j) { return j.id; }).join(); if (ids !== places) { places = ids; sieges = {}; remplir(salle, l.map(function (j, i) { var p = place(i, l.length), x = sieges[j.id] = { p: p, dits: h('div.uc-bulles'), marque: h('span.uc-marque') }; return (x.el = h('div.uc-siege', { style: 'left:' + p[0] + '%;top:' + p[1] + '%;--c:' + j.couleur }, h('div.uc-qui', {}, h('span.pion', { style: '--c:' + j.couleur }, j.emoji), h('b', {}, j.nom), x.marque), x.dits)); })); }
      l.forEach(function (j) { var x = sieges[j.id]; x.el.className = 'uc-siege' + (j.vivant ? '' : ' parti') + (s.parleur === j.id ? ' parle' : '') + (s.cibles && s.cibles.indexOf(j.id) >= 0 ? ' vise' : ''); remplir(x.marque, j.role ? ROLES[j.role][0] : s.phase === 'vote' && j.aVote ? '🗳️' : s.phase === 'mots' && j.pret ? '✓' : null); remplir(x.dits, s.table.indices === 'dessin' ? null : indices(j, l.length > 8 ? 2 : 3)); });
      var r = sieges[s.parleur] || sieges[s.part]; bete.style.setProperty('--rx', r ? (r.p[0] - 50) / 6 + 'px' : 0); bete.style.setProperty('--ry', r ? (r.p[1] - 48) / 5 + 'px' : 0);
    }
    function centre(s) {
      if (s.phase === 'indice') return [h('h1', {}, nom(s, s.parleur)), s.caprice ? caprice(s) : h('p', {}, 'Un indice, ni trop clair, ni trop flou')];
      if (s.phase === 'dessin') return [h('h1', {}, s.rendus[0] ? s.rendus[0] + ' sur ' + s.rendus[1] + ' ont fini' : 'Dessinez !'), s.caprice ? caprice(s) : h('p', {}, 'Ce que votre mot vous évoque, sans lettres ni chiffres')];
      if (s.phase === 'debat') return [h('h1', {}, 'Qui sonne faux ?'), h('p', {}, 'Débattez, puis touchez « Prêt à voter »')];
      if (s.phase === 'vote') return [h('h1', {}, s.cibles ? 'Égalité, on revote' : 'Votez'), h('p', {}, s.cibles ? 'Entre ' + s.cibles.map(function (i) { return nom(s, i); }).join(' et ') : 'Sur vos téléphones, en secret')];
      if (s.phase === 'devine') return [h('h1', {}, nom(s, s.part) + ' cherche votre mot'), h('p', {}, 'Une bonne réponse, et les imposteurs gagnent')]; return null;
    }
    // Les cadres prennent toute la place que l'écran laisse, quel que soit le nombre de joueurs et de dessins.
    function mur(s) {
      var l = alaTable(s), g = galerie(s, s.phase === 'vote'), t = Math.max.apply(null, l.map(function (j) { return j.indices.length; }).concat(1)), large = innerWidth / innerHeight * 100 * 0.94, mieux = 0, c, taille; // en centièmes de la hauteur
      for (c = 1; c <= l.length; c++) { taille = Math.min((large / c - 3) / t - 1, 76 / Math.ceil(l.length / c) - 8); if (taille > mieux) { mieux = taille; g.style.gridTemplateColumns = 'repeat(' + c + ', auto)'; } }
      g.style.setProperty('--uc-f', mieux + 'vh'); return h('div.uc-mur', {}, h('h1', {}, s.phase === 'debat' ? 'Quel dessin sonne faux ?' : s.cibles ? 'Égalité, on revote' : 'Votez sur vos téléphones'), g);
    }
    function montrer(s) {
      var j = trouver(s, s.parleur), d = j && j.indices[j.indices.length - 1]; if (!d) return null; var c = vignette(d), part = 0, m = d.dessin.length && setInterval(function () { part += 0.045; tracer(c, d.dessin, Math.min(1, part)); if (part >= 1 || !c.isConnected && part > 0.2) clearInterval(m); }, 60);
      if (d.dessin.length) { c.width = c.height = 600; tracer(c, d.dessin, 0); } return h('div.uc-mur.uc-seul', {}, h('span.uc-feuilles', {}, c), h('h1', {}, h('span.pion', { style: '--c:' + j.couleur }, j.emoji), ' ', j.nom));
    }
    function carte(s) {
      if (s.phase === 'expo') return montrer(s); if (s.table.indices === 'dessin' && (s.phase === 'debat' || s.phase === 'vote')) return mur(s);
      if (s.phase === 'mots') return h('div.scene.uc-scene', { style: '--f:#ffc94a' }, h('h1', {}, s.manche === 1 ? glisses(s.roles) : 'Manche ' + s.manche + ', nouveaux rôles'), regles(s), h('p.consigne', {}, h('b', {}, infiltres(s.roles) + '.')), h('p', {}, 'Regardez votre mot sur votre téléphone, sans le montrer.'), h('p.reponses', {}, alaTable(s).map(function (j) { return jetonJoueur(j, j.pret || j.bot ? '.ok' : ''); })));
      if (s.phase === 'depart') { var j = trouver(s, s.part); return h('div.scene.uc-scene' + (j ? '.r-' + j.role : ''), { style: '--f:' + (j && j.role !== 'civil' ? '#4fe08a' : '#ff6a4d') }, j ? [h('div.uc-depart', {}, h('span.pion.grand', { style: '--c:' + j.couleur }, j.emoji), h('h1', {}, j.nom + ' quitte la table'), h('p.uc-revele', {}, 'C’était ' + ROLES[j.role][2]))] : [h('h1', {}, s.parole), h('p.consigne', {}, s.blancs >= 2 ? '' : 'Encore un vote sans départ, et les imposteurs gagnent.')], votes(s)); }
      if (s.phase === 'bilan') return h('div.scene.grande.uc-scene' + (s.joueurs.length > 6 || s.verres.length > 2 ? '.uc-serre' : ''), { style: '--f:' + (s.resultat.camp === 'civils' ? '#4fe08a' : '#ff6a4d') }, h('h1', {}, s.resultat.titre), h('p', {}, s.resultat.raison + '.'), mots(s), verres(s), bilan(s), s.resultat.remarque ? h('p.uc-remarque', {}, '« ' + s.resultat.remarque + ' »') : null);
      if (s.phase === 'fin') return h('div.scene.uc-scene', { style: '--f:#ffc94a' }, podium(s)); return null;
    }
    return { el: el, fin: function () {}, maj: function (s) {
      dit.textContent = s.pause ? 'Pause' : s.phase === 'fin' ? '' : 'Manche ' + s.manche + ' sur ' + s.total + (s.tour ? ', tour ' + s.tour + (s.tour < s.avantVote ? ' sur ' + s.avantVote + ' avant le vote' : '') : ''); asseoir(s);
      var k = [s.phase, s.cle, s.phase === 'mots' ? s.joueurs.map(function (j) { return j.pret; }) : '', s.phase === 'bilan' ? JSON.stringify(s.verres) : '', s.rendus, s.phase === 'vote' && s.table.indices === 'dessin' ? s.joueurs.map(function (j) { return +j.aVote; }) : ''].join(); el.classList.toggle('uc-plein', s.phase === 'fin' || s.table.indices === 'dessin' && ['expo', 'debat', 'vote'].indexOf(s.phase) >= 0); if (k === cle) return; cle = k; remplir(milieu, centre(s)); remplir(voile, carte(s)); bete.classList.toggle('rugit', s.phase === 'depart');
    } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.table, assez = s.joueurs.length >= 3;
    var K = s.choix, n = s.joueurs.length, manque = r.places - n, classique = r.consignes === 'aucune';
    function nombres(de, a) { var l = []; for (var i = de; i <= a; i++) l.push({ v: i, t: String(i) }); return l; }
    function pourcent(x) { return Math.round(x * 20) * 5; } // à 5 % près : c'est une estimation
    return h('div', {}, assez ? h('p', {}, h('b', {}, 'À ' + n + ' : '), infiltres(s.roles).replace(/^U/, 'u') + ', ' + s.total + ' manche' + (s.total > 1 ? 's' : '') + ', environ ' + s.minutes + ' minutes.' + (s.avantVote > 1 ? ' Deux tours ' + (r.indices === 'dessin' ? 'de dessins' : 'd’indices') + ' avant de voter.' : '') + (classique ? ' Mode classique, sans consignes.' : '')) : h('p', {}, 'Dès 3 joueurs, encore mieux à 5 ou plus.'),
      manque > 0 ? h('p.note', {}, 'Il manque ' + manque + ' joueur' + (manque > 1 ? 's' : '') + ' : il n’y a plus de joueur IA disponible. Vous pouvez aussi commencer à ' + n + '.') : null,
      assez ? h('p.note', {}, 'Les civils gagnent environ ' + pourcent(s.chances) + ' % des manches. Victoire des civils : ' + points(s.gains.civils) + ' chacun. Victoire des imposteurs : ' + points(s.gains.infiltres) + ' chacun. En moyenne, les deux camps rapportent autant.' + (s.limite ? ' ' + survie(s) : '')) : null,
      hote ? [h('label', {}, 'Les joueurs'), rang([{ v: 0, t: 'Libre' }].concat(nombres(Math.max(3, K.humains), 12)), r.places, regler('places'), '.uc-nombres'), h('p.note', {}, r.places ? 'Les places vides vont à des joueurs IA. Ils laissent leur place dès que quelqu’un arrive.' : 'Tous ceux qui entrent jouent, jusqu’à 12.'),
        h('label', {}, 'Les imposteurs'), rang([{ v: 0, t: 'D’office' }].concat(nombres(1, K.max)), r.imposteurs, regler('imposteurs'), '.uc-nombres'),
        h('label', {}, 'Mr. White'), rang(nombres(0, K.whites), r.whites, regler('whites'), '.uc-nombres'), h('p.note', {}, 'Il n’a pas de mot et il le sait : à lui de faire semblant.' + (r.whites > s.roles.whites ? ' Pas encore assez de joueurs' + (s.roles.whites ? ' pour en avoir ' + r.whites : ' : il viendra à partir de ' + K.minWhite) + '.' : '') + (r.imposteurs > s.roles.imposteurs ? ' Pas encore assez de joueurs pour ' + r.imposteurs + ' imposteurs.' : '') + ' Les imposteurs et Mr. White restent toujours moins nombreux que les civils.'),
        h('label', {}, 'Les consignes de la Bête'), rang([{ v: 'toutes', t: r.indices === 'dessin' ? 'Avec' : 'Toutes' }].concat(r.indices === 'dessin' ? [] : [{ v: 'sansLettres', t: 'Sans les lettres' }], [{ v: 'aucune', t: '🎯 Mode classique' }]), r.indices === 'dessin' && r.consignes === 'sansLettres' ? 'toutes' : r.consignes, regler('consignes')), h('p.note', {}, classique ? 'Aucune consigne : un indice libre à chaque tour, comme dans le jeu d’origine.' : r.indices === 'dessin' ? 'Dès le deuxième tour, la Bête impose une façon de dessiner.' : r.consignes === 'sansLettres' ? 'La Bête impose encore un verbe, une couleur ou une émotion, mais plus rien sur les lettres.' : 'Dès le deuxième tour, la Bête impose une façon de répondre : un mot qui commence par une lettre, un verbe, une couleur…'),
              h('label', {}, 'Les indices'), rang([{ v: 'ecrit', t: '✍️ Écrits' }, { v: 'dessin', t: '✏️ Dessinés' }, { v: 'voix', t: '🗣️ À voix haute' }], r.indices, regler('indices')), h('p.note', {}, r.indices === 'ecrit' ? 'Chacun tape son indice, il reste affiché. Le PC refuse un mot déjà dit et vérifie les consignes de la Bête. Parfait à distance ou avec des joueurs IA, qui savent alors les lire.' : r.indices === 'dessin' ? 'Tout le monde dessine en même temps ce que son mot lui évoque, puis les dessins se montrent un par un. Les joueurs IA dessinent aussi.' : 'Plus vivant : le téléphone dit seulement à qui le tour. À vous de surveiller les répétitions et les consignes.'),
        h('label', {}, 'Les deux mots'), rang([{ v: 'loin', t: 'Cousins' }, { v: 'proches', t: 'Proches' }, { v: 'jumeaux', t: 'Presque jumeaux' }, { v: 'adapte', t: 'S’adaptent à vous' }], r.mots, regler('mots')),
        h('label', {}, 'Thème'), rang([{ v: 'tout', t: 'Mélange' }].concat(s.themes.map(function (t) { return { v: t, t: t }; })), r.theme, regler('theme'), '.uc-themes')] : h('p.note', {}, r.indices === 'ecrit' ? 'Les indices s’écrivent sur le téléphone.' : r.indices === 'dessin' ? 'Les indices se dessinent sur le téléphone.' : 'Les indices se donnent à voix haute.'));
  }

  // ---------- image d'entrée ----------
  // Un dîner aux chandelles. Cinq civils, cinq ombres sur le mur, et l'une d'elles n'est pas humaine.
  function affiche() {
    var s = '<defs><radialGradient id="uc-mur" cx=".5" cy=".62" r=".75"><stop offset="0" stop-color="#ffb45e"/><stop offset=".45" stop-color="#b8502f"/><stop offset="1" stop-color="#3a1426"/></radialGradient><radialGradient id="uc-feu" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#ffd36b" stop-opacity=".7"/><stop offset="1" stop-color="#ffb45e" stop-opacity="0"/></radialGradient><linearGradient id="uc-nappe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6e2"/><stop offset="1" stop-color="#d9b48f"/></linearGradient><linearGradient id="uc-vin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c2224a"/><stop offset="1" stop-color="#7d1230"/></linearGradient></defs><rect width="320" height="150" fill="url(#uc-mur)"/>', i;
    for (i = 0; i < 17; i++) s += '<path d="M' + (i * 20) + ' 0V112" stroke="#3a1426" stroke-width="7" opacity=".10"/>';
    s += '<g fill="none" stroke="#3a1426" stroke-width="3" opacity=".35"><rect x="8" y="14" width="30" height="38" rx="3"/><rect x="284" y="10" width="28" height="34" rx="3"/></g>';
    function ombre(x, k) { return '<path transform="translate(' + x + ' 116) scale(' + k + ')" d="M-30 0 Q-28 -34 -11 -38 Q-20 -46 -20 -58 Q-20 -78 0 -78 Q20 -78 20 -58 Q20 -46 11 -38 Q28 -34 30 0Z"/>'; }
    s += '<g fill="#2a0d20" opacity=".55">' + ombre(38, 1.1) + ombre(100, 1.18) + ombre(160, 1.12) + ombre(288, 1.1) + '</g>';
    // l'ombre de trop
    s += '<g transform="translate(224 116)"><g fill="#1a0616"><path d="M-46 0 Q-50 -40 -34 -58 Q-42 -84 -26 -98 Q-40 -110 -34 -128 Q-22 -112 -12 -106 Q0 -110 12 -106 Q24 -112 38 -128 Q42 -108 28 -98 Q42 -84 34 -58 Q50 -40 46 0Z"/><path d="M-40 -44 Q-66 -52 -64 -80 Q-60 -88 -56 -80 Q-56 -62 -34 -62ZM40 -44 Q66 -50 62 -84 Q58 -92 54 -84 Q56 -64 34 -62Z"/><path d="M-64 -78 l-7 -9 M-60 -82 l-1 -12 M-57 -78 l6 -9 M62 -82 l8 -9 M58 -86 l0 -12 M55 -82 l-7 -8" stroke="#1a0616" stroke-width="4" stroke-linecap="round"/></g><g fill="#ffe14d"><ellipse cx="-13" cy="-86" rx="7" ry="5" transform="rotate(14 -13 -86)"/><ellipse cx="13" cy="-86" rx="7" ry="5" transform="rotate(-14 13 -86)"/><circle cx="0" cy="-97" r="3.4"/></g><g fill="#1a0616"><ellipse cx="-12" cy="-85" rx="1.8" ry="4"/><ellipse cx="12" cy="-85" rx="1.8" ry="4"/><circle cy="-96.5" r="1.3"/></g><path d="M-19 -74 Q0 -62 19 -74 Q12 -56 0 -56 Q-12 -56 -19 -74Z" fill="#ff6a4d"/><path d="M-15 -71.5 l4 6 3.5 -4 3.5 5.5 4 -5.500 4 5.500 3.500 -5.500 3.500 4 4 -6 Q0 -62 -15 -71.500Z" fill="#fff6e2"/></g>';
    s += '<circle cx="160" cy="92" r="92" fill="url(#uc-feu)" opacity=".75"/>';
    function invite(x, c, peau, cheveux, regard, bouche, plus) {
      return '<g transform="translate(' + x + ' 116)"><path d="M-23 4 Q-23 -22 0 -23 Q23 -22 23 4Z" fill="' + c + '"/><path d="M-7 -22 L0 -12 L7 -22Z" fill="#fff6e2"/><circle cy="-36" r="15.500" fill="' + peau + '"/>' + cheveux + '<circle cx="' + (-5.500 + regard) + '" cy="-36" r="2" fill="#2a0d20"/><circle cx="' + (5.500 + regard) + '" cy="-36" r="2" fill="#2a0d20"/><path d="' + bouche + '" fill="none" stroke="#2a0d20" stroke-width="2" stroke-linecap="round"/>' + (plus || '') + '</g>';
    }
    s += invite(38, '#2f8f86', '#f3c9a2', '<path d="M-16 -36 Q-18 -54 0 -54 Q18 -54 16 -36 Q10 -46 -2 -46 Q-12 -46 -16 -36Z" fill="#5a2a1c"/>', 2, 'M-3 -28 Q1 -30 5 -28');
    s += invite(100, '#ffc94a', '#8a5638', '<path d="M-16 -34 Q-22 -58 0 -56 Q22 -58 16 -34 Q18 -22 13 -20 Q14 -42 0 -46 Q-14 -42 -13 -20 Q-18 -22 -16 -34Z" fill="#24110f"/>', 2, 'M-2 -28 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0');
    s += invite(160, '#e9e2f5', '#ffd9b8', '<path d="M-15 -42 Q-8 -54 2 -52 Q14 -52 15 -40 Q4 -46 -15 -42Z" fill="#d9d2c6"/><path d="M-9 -30 Q0 -34 9 -30 Q6 -25 0 -28 Q-6 -25 -9 -30Z" fill="#d9d2c6"/>', 2, 'M-3 -25 h6', '<path d="M-10 -42 l6 2 M10 -42 l-6 2" stroke="#2a0d20" stroke-width="2" stroke-linecap="round"/>');
    // celle dont l'ombre ment : un sourire très sage, un doigt sur les lèvres
    s += invite(224, '#c2224a', '#f7d3b4', '<path d="M-17 -30 Q-20 -55 0 -55 Q20 -55 17 -30 Q14 -44 4 -47 Q-10 -46 -17 -30Z" fill="#ff8a3d"/>', -1, 'M-7 -29 Q0 -22 7 -29', '<path d="M12 -2 Q18 -14 3 -21" fill="none" stroke="#c2224a" stroke-width="9" stroke-linecap="round"/><circle cx="3" cy="-20" r="4.500" fill="#f7d3b4"/><path d="M2 -21 L0 -31" stroke="#f7d3b4" stroke-width="4" stroke-linecap="round"/>');
    s += invite(288, '#4b5fb0', '#c98a5e', '<path d="M-17 -44 h34 l-3 -5 q-4 -9 -14 -9 q-10 0 -14 9Z" fill="#2b3566"/>', -3, 'M-5 -28 Q0 -31 5 -28', '<path d="M-19 -50 q-3 5 0 7 q3 -2 0 -7Z" fill="#8ec5ff"/>');
    // la table
    s += '<path d="M0 116 Q160 106 320 116 V150 H0Z" fill="url(#uc-nappe)"/><path d="M0 116 Q160 106 320 116" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>';
    function verre(x, y) { return '<g transform="translate(' + x + ' ' + y + ')"><ellipse cy="15" rx="7" ry="2" fill="#a8785a" opacity=".5"/><path d="M0 4 V14 M-5 14 H5" stroke="#fffdf5" stroke-width="2" stroke-linecap="round"/><path d="M-6 -8 Q-7 5 0 5 Q7 5 6 -8Z" fill="#fffdf5" opacity=".55"/><path d="M-6 -3 Q-6 4 0 4 Q6 4 6 -3Z" fill="url(#uc-vin)"/></g>'; }
    function carton(x, y, r, c) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><rect x="-13" y="-8" width="26" height="16" rx="2.500" fill="' + c + '" stroke="#7a4a35" stroke-width="1.500"/><path d="M-7 -1.500 h14 M-5 2.500 h10" stroke="#fff6e2" stroke-width="2" stroke-linecap="round" opacity=".85"/></g>'; }
    s += carton(38, 136, -7, '#2f8f86') + carton(100, 134, 5, '#2f8f86') + carton(200, 134, -4, '#2f8f86') + carton(252, 137, 7, '#c2224a') + verre(68, 126) + verre(131, 124) + verre(226, 125) + verre(288, 128);
    s += '<ellipse cx="160" cy="142" rx="17" ry="4" fill="#a8785a" opacity=".6"/><path d="M147 141 q13 6 26 0 l-3 -4 h-20Z" fill="#d99a35"/><rect x="155" y="112" width="10" height="27" rx="2" fill="#fffdf5"/><path d="M155 116 q-3 6 0 9Z" fill="#fffdf5"/><circle cx="160" cy="102" r="20" fill="url(#uc-feu)"/><path d="M160 91 Q168 103 160 112 Q152 103 160 91Z" fill="#ff9b3d"/><path d="M160 98 Q164 105 160 111 Q156 105 160 98Z" fill="#fff3c4"/>';
    return '<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Undercover">' + s + '</svg>';
  }
  return { icone: '🕵️', affiche: affiche, depart: 'Passer à table', duree: 'Nombre de manches', trinque: 'À chaque manche, le camp perdant trinque.', signature: function (s) { return [s.table, s.total, s.minutes, s.roles, s.themes, s.choix]; }, etiquette: function (j, s) { return j.bot ? 'joueur IA' : j.id === s.hote ? 'hôte' : j.portrait; }, attente: attente, telephone: telephone, tele: tele };
})();
