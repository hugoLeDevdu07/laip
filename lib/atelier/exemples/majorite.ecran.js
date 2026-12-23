function ecran(vue, kit) {
  const h = kit.h, tete = [kit.temps(vue.reste, vue.total), h('p.sous', {}, 'Manche ' + vue.manche + ' sur ' + vue.manches), h('h1', {}, vue.question)];
  if (vue.phase === 'question') {
    if (kit.tele) return h('div.colonne', {}, tete, h('div.grille.deux', {}, vue.choix.map((c, i) => h('div.carte.ton' + i, {}, c))), h('div.ligne', {}, kit.joueurs.map((j) => kit.pion(j.id, { nom: true, eteint: !vue.prets.includes(j.id) }))));
    if (vue.mienne !== null) return h('div.colonne', {}, tete, h('div.carte.ton' + vue.mienne, {}, vue.choix[vue.mienne]), h('p.sous', {}, 'On attend les autres'));
    return h('div.colonne', {}, tete, kit.choix(vue.choix.map((c, i) => ({ texte: c, action: { type: 'reponse', v: i }, classe: 'ton' + i }))));
  }
  const max = Math.max(...vue.voix, 1);
  return h('div.colonne', {}, tete, vue.choix.map((c, i) => h('div.barre', {}, h('i.ton' + i, { style: 'width:' + vue.voix[i] / max * 100 + '%' }), h('b', {}, c), h('span.ligne', {}, kit.joueurs.filter((j) => vue.reponses[j.id] === i).map((j) => kit.pion(j.id))))),
    kit.tele ? kit.classement(vue.points, vue.gains) : h('p.geant' + (vue.gains[kit.moi] ? '.bien' : '.mal'), {}, vue.gains[kit.moi] ? '+' + vue.gains[kit.moi] : 'Raté'));
}
