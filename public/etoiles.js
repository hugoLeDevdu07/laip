// Les étoiles : chaque joueur note un jeu de 1 à 5, et les listes de jeux se rangent selon ces notes.
// Le PC envoie les moyennes à tous les écrans et ses propres notes à chacun ; ici on les affiche, on les change et on trie.
var Etoiles = (function () {
  var TRIS = [{ v: 'habituel', t: 'Par thème' }, { v: 'moi', t: 'Mes préférés' }, { v: 'tous', t: 'Mieux notés' }], CLE = 'laip-tri';
  var tous = {}, miennes = {}, sig = '', tri = 'habituel', o = {};
  try { var g = localStorage.getItem(CLE); if (TRIS.some(function (t) { return t.v === g; })) tri = g; } catch (e) { /* navigation privée */ }
  function moyenne(id) { return tous[id] ? tous[id][0] : 0; }
  function votes(id) { return tous[id] ? tous[id][1] : 0; }
  function bilan(id) { return votes(id) ? moyenne(id).toFixed(1).replace('.', ',') + ' sur 5, ' + votes(id) + ' avis' : 'Pas encore noté'; }
  function envoyer(id, n) { return api('/api/note', { jeu: id, etoiles: n }).then(function (r) { R.suivre(r.notes, r.miennes); if (o.change) o.change(); }); }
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
    suivre: function (t, m) {
      var s = JSON.stringify([t, m]); if (s === sig) return; sig = s; tous = t || {}; miennes = m || {};
      [].forEach.call(document.querySelectorAll('.etoiles-vivantes'), function (e) { e.majEtoiles(); });
    },
    // Ce qui décide de l'ordre affiché. Les notes des autres n'y sont pas : elles changent le chiffre, et l'ordre au prochain passage.
    signature: function () { return JSON.stringify([tri, miennes]); },
    range: function () { return tri !== 'habituel'; },
    // Du mieux noté au moins bien, jeux sans note à la fin. À égalité : la moyenne, le nombre d'avis, puis l'ordre habituel.
    trier: function (liste) {
      if (tri === 'habituel') return liste.slice();
      return liste.map(function (j, i) { return { j: j, i: i, k: [tri === 'moi' ? miennes[j.id] || 0 : 0, moyenne(j.id), votes(j.id)] }; }).sort(function (a, b) { return b.k[0] - a.k[0] || b.k[1] - a.k[1] || b.k[2] - a.k[2] || a.i - b.i; }).map(function (x) { return x.j; });
    },
    reglage: function (rang, change) { return h('div.tri-jeux', {}, h('span', {}, 'Ranger par'), rang(TRIS, tri, function (v) { tri = v; try { localStorage.setItem(CLE, v); } catch (e) { /* navigation privée */ } change(); })); },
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
