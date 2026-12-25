// Les crédits, tout en bas de l'accueil : le dépôt, un moyen d'écrire, et un don le jour où DON contient une adresse. Vide, le bouton n'existe pas.
var Credits = (function () {
  var DEPOT = 'https://github.com/hugoLeDevdu07/laip', DON = '';
  function lien(adresse, icone, titre, texte) { return h('a.cr-lien', { href: adresse, target: '_blank', rel: 'noopener noreferrer' }, h('span', { 'aria-hidden': 'true' }, icone), h('span', {}, h('b', {}, titre), h('small', {}, texte)), h('i', { 'aria-hidden': 'true' }, '›')); }
  function contenu() {
    return h('div.cr', {}, h('p', {}, 'LAIP est un projet libre et gratuit de hugoLeDevdu07, programmé avec Claude. Chacun peut l’installer, le modifier et le partager.'),
      lien(DEPOT + '/issues/new', '💬', 'Envoyer un message', 'Une idée, un bug, un mot gentil. Il faut un compte GitHub, et le message est public.'),
      lien(DEPOT, '⭐', 'LAIP sur GitHub', 'Le code, les nouvelles versions et le mode d’emploi.'),
      DON ? lien(DON, '❤️', 'Faire un don', 'Pour soutenir le projet, seulement si tu en as envie.') : null,
      h('p.note', {}, 'Merci à Bricolage Grotesque (police, licence OFL), three.js (3D, MIT), Noto Emoji de Google (visages de deux images d’entrée, Apache 2.0), Supertonic 3 de Supertone (voix, OpenRAIL-M) et au Lefff de Benoît Sagot, Inria (dictionnaire, LGPL-LR). LAIP est sous licence MIT.'));
  }
  return { contenu: contenu };
})();
