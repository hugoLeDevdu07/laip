// Réactions à la fin d'un défi. Une seule barre pour tous les jeux, en bas du téléphone, posée par app.js quand le PC dit que c'est le moment (Salon.peutReagir).
// Les écrans rétrécissent de sa hauteur (style.css, body.reagit). Les cinq smileys de la barre sont les mêmes sur toute la plateforme ; « + » ouvre tous les autres.
var Reactions = (function () {
  var ORIGINE = ['🔥', '😂', '😱', '👏', '😴'], NOMS = { '🔥': 'bravo', '😂': 'drôle', '😱': 'choc', '👏': 'applaudir', '😴': 'ennuyeux' };
  var TOUS = [['Bravo', '🔥 👏 🎉 🥳 🤩 😍 ❤️ 💪 👑 🏆 👍 💯'], ['Rire', '😂 🤣 😜 🤪 😏 😎 🤡 🙈 🍿 💩 🐔 🤦'], ['Choc', '😱 🤯 😳 😬 🙀 👀 💥 ⚡ 🫣 🤔 🧐 🙏'], ['Aïe', '😴 🥱 👎 😭 😡 🤬 😈 💀 ⚰️ 👻 🤢 🥶'], ['Soirée', '🍻 🥂 🍸 🍕 🕺 💃 🎤 🎲 🦄 🐺 🚀 💔']];
  var barre = null, ouverte = false, liste = ORIGINE, relire = null, o = {};
  function saute(b) { b.classList.remove('saute'); void b.offsetWidth; b.classList.add('saute'); }
  function bouton(e) { return h('button', { type: 'button', 'aria-label': 'Réagir ' + e + (NOMS[e] ? ' ' + NOMS[e] : ''), onclick: function (x) { saute(x.currentTarget); Effets.vibrer('touche'); o.envoyer(e); } }, e); }
  function palette(f) { return h('div.palette-reactions', {}, TOUS.map(function (g) { return [h('h3', {}, g[0]), h('div', {}, g[1].split(' ').map(f))]; })); }
  function plus() {
    o.feuille('Réagir', h('div', {}, palette(bouton), h('button.lien', { type: 'button', onclick: R.choisir }, 'Changer les cinq de la barre'))); ouverte = true;
  }
  function peindre() { if (barre) remplir(barre, typeof Agents === 'undefined' ? null : Agents.boutonReaction(), liste.map(bouton), h('button.plus', { type: 'button', 'aria-label': 'Tous les smileys', onclick: plus }, '+')); }
  var R = {
    brancher: function (x) { o = x; }, // envoyer(emoji), feuille(titre, contenu), fermer(), enregistrer(liste) → promesse
    boutons: function () { return liste.map(bouton); },
    liste: function () { return liste; },
    repeindre: peindre,
    regler: function (l) { if (!l || l.join() === liste.join()) return; liste = l; peindre(); if (relire) relire(); },
    // Le choix commun : on touche une place, puis le smiley à y mettre.
    choisir: function () {
      ouverte = false; var l = liste.slice(), place = 0, cinq = h('div.cinq-reactions'), libre = h('input', { type: 'text', 'class': 'smiley-libre', maxlength: 20, autocomplete: 'off', placeholder: 'Ou un autre, avec ton clavier', 'aria-label': 'Un autre smiley' }), ok = h('button.principal', { type: 'button', onclick: function () { ok.disabled = true; o.enregistrer(l).then(o.fermer, function (e) { ok.disabled = false; dire(e.message); }); } }, 'Garder ces cinq-là');
      function mettre(e) { var i = l.indexOf(e); if (i >= 0) l[i] = l[place]; l[place] = e; place = (place + 1) % l.length; voir(); } // déjà dans la barre : les deux échangent leur place
      function voir() { remplir(cinq, l.map(function (e, i) { return h('button', { type: 'button', 'aria-pressed': String(i === place), 'aria-label': 'Place ' + (i + 1) + ', ' + e, onclick: function () { place = i; voir(); } }, e); })); }
      libre.addEventListener('change', function () { var v = libre.value.trim(); if (v) mettre(v); libre.value = ''; }); voir();
      o.feuille('Smileys de réaction', h('div', {}, h('p', {}, 'Touche une place, puis le smiley à y mettre. Ce choix vaut pour tout le monde, dans tous les jeux.'), cinq, ok, palette(function (e) { return h('button', { type: 'button', 'aria-label': 'Choisir ' + e, onclick: function () { mettre(e); } }, e); }), libre,
        h('button.lien', { type: 'button', onclick: function () { l = ORIGINE.slice(); place = 0; voir(); } }, 'Remettre ceux d’origine')));
    },
    entree: function () { var e = h('small'), b = h('button.creer-jeu.choix-reactions', { type: 'button', onclick: R.choisir }, h('span.gros', {}, '😜'), h('span', {}, h('b', {}, 'Smileys de réaction'), e)); relire = function () { e.textContent = liste.join(' '); }; relire(); return b; },
    montrer: function (oui) {
      oui = !!oui; if (oui === !!barre) return; document.body.classList.toggle('reagit', oui);
      if (oui) { barre = h('div.barre-reactions', { role: 'group', 'aria-label': 'Réagir' }); peindre(); document.body.appendChild(barre); }
      else { barre.remove(); barre = null; if (ouverte) { ouverte = false; o.fermer(); } } // le défi suivant commence : le choix ne doit pas le cacher
    } };
  return R;
})();
