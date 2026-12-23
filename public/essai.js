// Contrôle automatique d'un jeu créé : montre chaque moment d'une partie simulée sur une fausse télé et un faux téléphone, et note ce qui cloche.
(function () {
  var c = location.hash.slice(1), erreurs = [], vues = [];
  function attendre(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function ouvrir(d, l, ht) {
    return new Promise(function (oui) {
      var suite = {}, n = 0, e = Cree.cadre({ id: 'essai', version: 1, nom: 'essai' }, { code: d.code, surErreur: function (t) { if (erreurs.indexOf(t) < 0) erreurs.push(t); }, surInspection: function (k, r) { if (suite[k]) suite[k](r); }, surPret: function () { oui(o); } });
      var o = { e: e, inspecter: function () { return new Promise(function (r) { var k = ++n; suite[k] = r; e.envoyer({ type: 'inspecter', n: k }); setTimeout(function () { r(null); }, 3000); }); } };
      e.el.style.width = l + 'px'; e.el.style.height = ht + 'px'; document.body.appendChild(e.el); setTimeout(function () { oui(o); }, 6000);
    });
  }
  api('/api/atelier/essai?c=' + encodeURIComponent(c)).then(function (d) {
    var js = d.joueurs.map(function (j) { return { id: String(j.id), nom: j.nom, emoji: j.emoji, couleur: j.couleur }; });
    function passer(tele) {
      return ouvrir(d, tele ? 1280 : 390, tele ? 720 : 700).then(function (o) {
        var suite = Promise.resolve();
        d.photos.forEach(function (p, i) { (tele ? [{ id: null, vue: p.tele }] : p.joueurs).forEach(function (v) { suite = suite.then(function () { o.e.voir({ vue: JSON.parse(v.vue), moi: v.id, joueurs: js, teleVisible: false, essai: true }); return attendre(260); }).then(o.inspecter).then(function (r) { vues.push({ photo: i, moi: v.id, r: r }); }); }); });
        return suite.then(function () { o.e.fin(); o.e.el.remove(); });
      });
    }
    return passer(true).then(function () { return passer(false); });
  }).catch(function (e) { erreurs.push('contrôle : ' + e.message); }).then(function () { return api('/api/atelier/essai', { c: c, erreurs: erreurs, vues: vues }); });
})();
