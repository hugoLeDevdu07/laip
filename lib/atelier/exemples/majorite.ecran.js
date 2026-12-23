const LETTRES = ['A', 'B', 'C', 'D'];
function entete(vue, kit) {
  const h = kit.h; return [kit.temps(vue.reste, vue.total), h('p.sous', {}, 'Manche ' + vue.manche + ' sur ' + vue.manches + (vue.manche === vue.manches ? ' · points doublés' : ''))];
}
function tele(vue, kit) {
  const h = kit.h; if (vue.bilan) { kit.son('top', 'b' + vue.manche); return kit.bilan(vue.bilan); }
  if (vue.phase === 'suspense') kit.cri('coeur', 's' + vue.manche);
  const max = Math.max(1, ...(vue.voix || [1]));
  return h('div.colonne', {}, entete(vue, kit), h('h1', {}, vue.question), h('div.grille.deux.panneaux', {}, vue.choix.map((c, i) => h('div.carte.panneau.ton' + i, {}, h('span.lettre', {}, LETTRES[i]), h('b', {}, c),
    vue.phase === 'suspense' ? h('span.ligne.qui', { style: 'opacity:' + (vue.voix[i] === max ? 1 : 0.6) }, kit.joueurs.filter((j) => vue.reponses[j.id] === i).map((j) => kit.pion(j.id))) : null))),
    vue.phase === 'question' ? h('div.ligne', {}, kit.joueurs.map((j) => kit.pion(j.id, { nom: true, eteint: !vue.prets.includes(j.id) }))) : null);
}
function telephone(vue, kit) {
  const h = kit.h;
  if (vue.bilan) { const l = vue.bilan.lignes.filter((x) => x.id === kit.moi)[0]; if (l) { kit.son(l.gain ? 'bien' : 'mal', 'b' + vue.manche); kit.vibrer(l.gain ? 80 : 250, 'b' + vue.manche); } return kit.bilan(vue.bilan); }
  const titre = kit.social ? h('p.sous.centre', {}, 'Réponds comme les autres, regarde la télé') : h('h1', {}, vue.question); // en social, la question se lit ensemble sur la télé
  if (vue.phase === 'suspense') return h('div.colonne.centre', {}, h('p.geant', {}, '🥁'), h('h2', {}, 'Qui pense comme toi ?'));
  if (vue.mienne !== null) return h('div.colonne', {}, entete(vue, kit), titre, h('div.carte.centre.ton' + vue.mienne, {}, LETTRES[vue.mienne] + ' · ' + vue.choix[vue.mienne]), h('p.sous.centre', {}, 'On attend ' + (kit.joueurs.filter((j) => !vue.prets.includes(j.id)).map((j) => j.nom).join(', ') || 'le verdict')));
  return h('div.colonne', {}, entete(vue, kit), titre, h('div.reponses' + (kit.social ? '.grandes' : ''), {}, kit.choix(vue.choix.map((c, i) => ({ texte: LETTRES[i] + ' · ' + c, action: { type: 'reponse', v: i }, classe: 'ton' + i })), kit.social ? { colonnes: 2 } : null)));
}
function ecran(vue, kit) { return kit.tele ? tele(vue, kit) : telephone(vue, kit); }
