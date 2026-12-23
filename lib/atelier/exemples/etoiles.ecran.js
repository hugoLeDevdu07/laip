function ecran(vue, kit) {
  const h = kit.h;
  // Le terrain glisse entre deux images du serveur : kit.doux(cle, valeur) lisse les positions.
  const terrain = kit.toile('terrain', 1600, 900, (c) => {
    c.clearRect(0, 0, 1600, 900); c.textAlign = 'center'; c.textBaseline = 'middle';
    vue.etoiles.forEach((o) => { c.font = (o.or ? 80 : 54) + 'px sans-serif'; c.fillText(o.or ? '🌟' : '⭐', o.x, o.y); });
    for (const id in vue.v) {
      const j = kit.joueur(id), x = kit.doux(id + 'x', vue.v[id][0]), y = kit.doux(id + 'y', vue.v[id][1]);
      c.fillStyle = j.couleur; c.globalAlpha = vue.v[id][2] ? 0.5 : 1; c.beginPath(); c.arc(x, y, 40, 0, 7); c.fill(); c.font = '46px sans-serif'; c.fillText(j.emoji, x, y + 3); c.globalAlpha = 1;
      if (id === kit.moi) { c.lineWidth = 7; c.strokeStyle = kit.couleur('encre'); c.stroke(); }
    }
  });
  if (kit.tele) return h('div.colonne', {}, kit.temps(vue.reste, vue.total), terrain, h('div.ligne', {}, kit.joueurs.map((j) => h('div.ligne.puce', {}, kit.pion(j.id), h('b', {}, j.nom + ' ' + vue.points[j.id])))));
  return h('div.colonne', {}, kit.temps(vue.reste, vue.total), h('p.geant', {}, vue.points[kit.moi]), kit.manche('pilote', (x, y) => ({ type: 'cap', x, y })), h('p.sous', {}, 'Glisse le doigt pour diriger ton vaisseau'), kit.teleVisible ? null : terrain);
}
