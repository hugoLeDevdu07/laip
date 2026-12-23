// Contrôle automatique d'un jeu créé : montre chaque moment d'une partie simulée sur une fausse télé et un faux téléphone, et note ce qui cloche.
(function () {
  var c = location.hash.slice(1), erreurs = [], vues = [];
  var REACTIONS = 64; // pendant un bilan ou une phase « resultat », LAIP pose sa rangée de réactions sous le jeu, sur le téléphone
  function attendre(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function ouvrir(d, l, ht) {
    return new Promise(function (oui) {
      var suite = {}, n = 0, e = Cree.cadre({ id: 'essai', version: 1, nom: 'essai' }, { code: d.code, surErreur: function (t) { if (erreurs.indexOf(t) < 0) erreurs.push(t); }, surInspection: function (k, r) { if (suite[k]) suite[k](r); }, surPret: function () { oui(o); } });
      var o = { e: e, inspecter: function () { return new Promise(function (r) { var k = ++n; suite[k] = r; e.envoyer({ type: 'inspecter', n: k }); setTimeout(function () { r(null); }, 3000); }); } };
      e.el.style.width = l + 'px'; e.el.style.height = ht + 'px'; document.body.appendChild(e.el); setTimeout(function () { oui(o); }, 6000);
    });
  }
  api('/api/atelier/essai?c=' + encodeURIComponent(c)).then(function (d) {
    var js = d.joueurs.map(function (j) { return { id: String(j.id), nom: j.nom, emoji: j.emoji, couleur: j.couleur }; }), equipe = function (p) { return p.equipe || js; }; // une photo prise à table pleine a ses propres joueurs
    // format : '' le téléphone courant, 'social' avec la télé comme écran principal, 'petit' un petit téléphone.
    function passer(tele, format) {
      return ouvrir(d, tele ? 1280 : format === 'petit' ? 360 : 390, tele ? 720 : format === 'petit' ? 560 : 700).then(function (o) {
        var suite = Promise.resolve();
        d.photos.forEach(function (p, i) { (tele ? [{ id: null, vue: p.tele }] : p.joueurs).forEach(function (v) { suite = suite.then(function () { var w = JSON.parse(v.vue); if (!tele) o.e.el.style.height = (format === 'petit' ? 560 : 700) - (w.bilan || w.phase === 'resultat' ? REACTIONS : 0) + 'px'; o.e.voir({ vue: w, moi: v.id, joueurs: equipe(p), teleVisible: format === 'social' || tele && !!d.social, social: format === 'social' || tele && !!d.social, essai: true }); return attendre(260); }).then(o.inspecter).then(function (r) { vues.push({ photo: i, moi: v.id, format: format || '', r: r }); }); }); });
        return suite.then(function () { o.e.fin(); o.e.el.remove(); });
      });
    }
    // LAIP demande ensuite des images de quelques moments : la télé en haut, dessous le téléphone en mode immersif puis en mode social.
    var trois = null;
    window.poser = function (i) {
      var p = d.photos[i], j = p.joueurs[0];
      return (trois || (trois = Promise.all([ouvrir(d, 1280, 720), ouvrir(d, 390, 660), ouvrir(d, 390, 660)]).then(function (t) { document.body.style.background = '#777'; [[0, 0], [130, 736], [760, 736]].forEach(function (xy, k) { t[k].e.el.style.left = xy[0] + 'px'; t[k].e.el.style.top = xy[1] + 'px'; }); return t; }))).then(function (t) {
        t.forEach(function (o, k) { var w = JSON.parse(k ? j.vue : p.tele); if (k) o.e.el.style.height = 660 - (w.bilan || w.phase === 'resultat' ? REACTIONS : 0) + 'px'; o.e.voir({ vue: w, moi: k ? j.id : null, joueurs: equipe(p), teleVisible: k !== 1, social: k !== 1, essai: true }); }); return attendre(900).then(function () { return true; });
      });
    };
    return passer(true).then(function () { return passer(false); }).then(function () { return d.social ? passer(false, 'petit').then(function () { return passer(false, 'social'); }) : null; });
  }).catch(function (e) { erreurs.push('contrôle : ' + e.message); }).then(function () { return api('/api/atelier/essai', { c: c, erreurs: erreurs, vues: vues }); });
})();
