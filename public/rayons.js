// Les sections de jeux, dans l'accueil et dans « Changer de jeu ». Le PC donne la liste et dit où va chaque jeu (lib/sections.js) : rien à tenir à jour ici.
// Par thème, chaque section est un rayon qu'on fait glisser. Rangés par étoiles, les jeux forment un seul classement. Une puce ne montre que sa section.
var Rayons = (function () {
  // Un jeu à plusieurs modes n'a qu'une entrée, celle dont il porte le nom.
  function entrees(accueil) { return accueil.jeux.filter(function (j) { return !j.mode || j.mode.de === j.id; }).concat(accueil.crees); }
  // o : jeux() et sections() au moment voulu, carte(j), rang, classe, choisie, change(section) et apres() une fois les cartes posées.
  function creer(o) {
    var puces = h('div.ra-puces', { role: 'group', 'aria-label': 'Sections' }), liste = h('div'), choisie = o.choisie || '';
    function choisir(id) { choisie = id; if (o.change) o.change(id); voir(); var p = puces.querySelector('[aria-pressed=true]'); if (p) puces.scrollLeft = p.offsetLeft - (puces.clientWidth - p.offsetWidth) / 2; }
    function voir() {
      var jeux = o.jeux(), sections = o.sections(), ranges = {}, x = puces.scrollLeft;
      jeux.forEach(function (j) { var s = sections.some(function (t) { return t.id === j.section; }) ? j.section : 'autres'; (ranges[s] = ranges[s] || []).push(j); });
      var pleines = sections.filter(function (s) { return ranges[s.id]; }); if (!ranges[choisie]) choisie = '';
      remplir(puces, [{ id: '', court: 'Tout' }].concat(pleines).map(function (s) { return h('button', { type: 'button', 'aria-pressed': String(s.id === choisie), style: '--ra:' + (s.couleur || 'var(--os)'), onclick: function () { choisir(s.id); } }, s.icone ? s.icone + ' ' + s.court : s.court); })); puces.scrollLeft = x;
      function grille(l) { return h('div.vitrine' + (o.classe || ''), {}, Etoiles.trier(l).map(o.carte)); }
      if (choisie || Etoiles.range()) remplir(liste, grille(choisie ? ranges[choisie] : jeux));
      else remplir(liste, pleines.map(function (s) {
        var l = ranges[s.id];
        return h('section.ra-rayon' + (l.length < 2 ? '.seul' : ''), { style: '--ra:' + s.couleur, 'data-section': s.id }, h('div.ra-titre', {}, h('h3', {}, h('span', { 'aria-hidden': 'true' }, s.icone), s.nom), l.length > 1 ? h('button', { type: 'button', 'aria-label': 'Voir les ' + l.length + ' jeux de ' + s.nom, onclick: function () { choisir(s.id); if (liste.getBoundingClientRect().top < 0) puces.scrollIntoView({ block: 'start' }); } }, 'Voir les ' + l.length) : null), grille(l));
      }));
      if (o.apres) o.apres();
    }
    return { el: h('div.ra', {}, Etoiles.reglage(o.rang, voir), puces, liste), voir: voir };
  }
  return { entrees: entrees, creer: creer };
})();
