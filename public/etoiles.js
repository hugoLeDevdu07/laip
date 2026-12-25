// Les étoiles : chaque joueur note un jeu de 1 à 5, et les listes de jeux se rangent selon ces notes.
// Le PC envoie les moyennes à tous les écrans et ses propres notes à chacun ; ici on les affiche, on les change et on trie.
var Etoiles = (function () {
  // Trois rangements ; les deux derniers existent pour tout le monde et pour soi.
  var TRIS = [{ v: 'habituel', t: 'Par thème' }, { v: 'joues', t: 'Plus joués' }, { v: 'avis', t: 'Avis' }], CLE = 'laip-tri';
  var QUI = { joues: [{ v: 'joues-tous', t: 'Par tout le monde' }, { v: 'joues-moi', t: 'Par moi' }], avis: [{ v: 'tous', t: 'Note de tous' }, { v: 'moi', t: 'Ma note' }] };
  var tous = {}, miennes = {}, jouees = {}, mesJouees = {}, sig = '', tri = 'habituel', o = {};
  try { var g = localStorage.getItem(CLE); if (QUI.joues.concat(QUI.avis).some(function (t) { return t.v === g; })) tri = g; } catch (e) { /* navigation privée */ }
  function moyenne(id) { return tous[id] ? tous[id][0] : 0; }
  function groupe() { return tri === 'habituel' ? tri : /^joues/.test(tri) ? 'joues' : 'avis'; }
  function votes(id) { return tous[id] ? tous[id][1] : 0; }
  function bilan(id) { return votes(id) ? moyenne(id).toFixed(1).replace('.', ',') + ' sur 5, ' + votes(id) + ' avis' : 'Pas encore noté'; }
  function envoyer(id, n) { return api('/api/note', { jeu: id, etoiles: n }).then(function (r) { R.suivre(r.notes, r.miennes); if (o.change) o.change(); }); }
  function cles(id) {
    var n = miennes[id] || 0, moi = mesJouees[id] || 0, eux = jouees[id] || 0;
    if (tri === 'joues-tous') return [eux, moi, 0]; if (tri === 'joues-moi') return [moi, eux, 0];
    if (tri === 'habituel') return [n > 3 ? n : n && n < 3 ? -1 : 0, moi, eux];
    return [tri === 'moi' ? n : 0, moyenne(id), votes(id)];
  }
  // Un morceau d'écran qui se remet à jour tout seul quand une note change, sans que la liste bouge sous le doigt.
  function vivant(e, maj) { e.classList.add('etoiles-vivantes'); e.majEtoiles = maj; maj(); return e; }
  function choix(id, nom, apres) {
    var el = h('div.cinq-etoiles', { role: 'group', 'aria-label': 'Ta note pour ' + nom }), occupe = false;
    return vivant(el, function () {
      var n = miennes[id] || 0;
      if (!el.firstChild) [1, 2, 3, 4, 5].forEach(function (i) { el.appendChild(h('button', { type: 'button', 'aria-label': pluriel(i, 'étoile'), onclick: function () {
        if (occupe) return; occupe = true; Effets.vibrer('touche'); envoyer(id, i).then(function () { occupe = false; if (apres) apres(); }, function (e) { occupe = false; dire(e.message); });
      } }, '★')); });
      [].forEach.call(el.children, function (b, i) { b.classList.toggle('pleine', i < n); b.setAttribute('aria-pressed', String(i + 1 === n)); });
    });
  }
  function ouvrir(j, retour) {
    var texte = h('p.centre'), retirer = h('button.lien', { type: 'button', onclick: function () { envoyer(j.id, 0).then(fini, function (e) { dire(e.message); }); } }, 'Retirer ma note');
    function fini() { o.fermer(); if (retour) retour(); }
    vivant(texte, function () { texte.textContent = bilan(j.id); });
    o.feuille('Ta note pour ' + j.nom, h('div.note-jeu', {}, choix(j.id, j.nom, function () { setTimeout(function () { if (texte.isConnected) fini(); }, 700); }), texte, h('div.rang', {}, retour ? h('button.secondaire', { type: 'button', onclick: fini }, 'Retour aux jeux') : null, miennes[j.id] ? retirer : null)));
  }
  var R = {
    brancher: function (x) { o = x; }, // feuille(titre, contenu), fermer(), change() quand ce joueur a changé une note
    suivre: function (t, m, p, mp) {
      p = p || jouees; mp = mp || mesJouees; var s = JSON.stringify([t, m, p, mp]); if (s === sig) return; sig = s; tous = t || {}; miennes = m || {}; jouees = p; mesJouees = mp;
      [].forEach.call(document.querySelectorAll('.etoiles-vivantes'), function (e) { e.majEtoiles(); });
    },
    // Ce qui décide de l'ordre affiché. Les notes et les parties des autres n'y sont pas : elles changent le chiffre, et l'ordre au prochain passage.
    // Par thème, noter un jeu ne le déplace pas non plus sous le doigt.
    signature: function () { return JSON.stringify(tri === 'habituel' ? [tri] : [tri, miennes, mesJouees]); },
    range: function () { return tri !== 'habituel'; },
    // Du premier au dernier, jeux sans note ou jamais joués à la fin. À égalité : l'avis ou les parties de tous, puis l'ordre habituel.
    // Par thème : ses favoris (4 ou 5 étoiles), puis ses plus joués, puis ceux de tout le monde ; un jeu qu'il a mal noté (1 ou 2) passe en dernier.
    trier: function (liste) {
      return liste.map(function (j, i) { return { j: j, i: i, k: cles(j.id) }; }).sort(function (a, b) { return b.k[0] - a.k[0] || b.k[1] - a.k[1] || b.k[2] - a.k[2] || a.i - b.i; }).map(function (x) { return x.j; });
    },
    reglage: function (rang, change) {
      var el = h('div.tri-jeux');
      function mettre(v) { tri = v; try { localStorage.setItem(CLE, v); } catch (e) { /* navigation privée */ } voir(); change(); }
      function voir() {
        var g = groupe(), moi = /moi$/.test(tri);
        remplir(el, h('span', {}, 'Ranger par'), rang(TRIS, g, function (v) { if (v !== g) mettre(QUI[v] ? QUI[v][moi ? 1 : 0].v : v); }), QUI[g] ? rang(QUI[g], tri, mettre, '.tri-qui') : null);
      } voir(); return el;
    },
    // Combien de parties finies, sous le nom du jeu.
    parties: function (id) {
      var el = h('small.parties-jouees'); return vivant(el, function () { var n = jouees[id] || 0, m = mesJouees[id] || 0; el.textContent = n ? '▶ ' + pluriel(n, 'partie') + (m ? ', dont ' + m + ' avec toi' : '') : 'Pas encore joué'; });
    },
    // La ligne sous un jeu : la moyenne, le nombre d'avis et sa propre note. La toucher permet de noter.
    ligne: function (j, retour) {
      var el = h('button.ligne-etoiles', { type: 'button', onclick: function () { ouvrir(j, retour); } });
      return vivant(el, function () {
        var n = miennes[j.id], v = votes(j.id);
        el.setAttribute('aria-label', 'Noter ' + j.nom + '. ' + bilan(j.id) + (n ? '. Ta note : ' + n : ''));
        remplir(el, h('span', {}, h('i' + (v ? '.pleine' : ''), {}, '★'), v ? h('b', {}, moyenne(j.id).toFixed(1).replace('.', ',')) : null, h('small', {}, v ? v + ' avis' : 'Aucun avis')), h('span.ma-note', {}, n ? ['Toi ', h('b', {}, n), h('i.pleine', {}, '★')] : 'Noter'));
      });
    },
    // En fin de partie, sous le podium de n'importe quel jeu. Rien à fermer : on peut l'ignorer et rejouer.
    fin: function (racine, s) {
      var p = s && s.phase === 'fin' && racine.querySelector('.podium'); if (!p || p.parentNode.querySelector('.note-fin')) return;
      var j = o.entree && o.entree(s.jeu) || { id: s.jeu, nom: s.nomJeu }; // les modes d'un jeu partagent ses étoiles
      var texte = h('small'); vivant(texte, function () { texte.textContent = miennes[j.id] ? 'Merci ! ' + bilan(j.id) : 'Touche une étoile pour noter'; });
      p.parentNode.insertBefore(h('div.note-jeu.note-fin', {}, h('b', {}, 'Ta note pour ' + j.nom), choix(j.id, j.nom), texte), p.nextSibling);
    },
  };
  return R;
})();
