// Le téléphone reste en portrait, même penché sur le côté. L'iPhone ne laisse pas une page verrouiller son orientation : quand le navigateur
// bascule en paysage, on tourne la page dans l'autre sens, et tout ce qui se mesure à l'écran (vw, vh, marges de l'encoche, doigt, cadres) suit.
// Le reste du code ne voit qu'un écran en portrait. Les capteurs, eux, sont liés au téléphone et non à l'écran : rien à corriger.
var Droit = (function () {
  var LIBRES = '.zo-tel, .cw-tel, .cl-tel', SAISIE = 'input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=color]), textarea, [contenteditable]'; // jeux qui savent s'afficher en paysage ; clavier, qui suit le navigateur
  // Le côté de l'écran où se trouve chaque bord du portrait, selon le sens où le téléphone est couché.
  var COTES = { '90': { top: 'left', right: 'top', bottom: 'right', left: 'bottom' }, '-90': { top: 'right', right: 'bottom', bottom: 'left', left: 'top' } };
  var AUTRE = { vw: 'vh', vh: 'vw', width: 'height', height: 'width', landscape: 'portrait', portrait: 'landscape' };
  function traduire(css, sens) {
    return css.replace(/(\d)([dsl]?)(vw|vh)\b/g, function (x, n, p, u) { return n + p + AUTRE[u]; }).replace(/safe-area-inset-(top|right|bottom|left)/g, function (x, c) { return 'safe-area-inset-' + COTES[sens][c]; });
  }
  function media(q) { return q.replace(/\b(width|height|landscape|portrait)\b/g, function (x) { return AUTRE[x]; }); }
  // Du point de l'écran (L x H, en paysage) au point du portrait redressé.
  function point(x, y, sens, L, H) { return sens === 90 ? [H - y, x] : [y, L - x]; }
  function boite(r, sens, L, H) { var a = point(r.left, r.top, sens, L, H), b = point(r.right, r.bottom, sens, L, H); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), r.height, r.width]; }
  var D = { sens: 0, traduire: traduire, media: media, point: point, boite: boite };
  if (typeof window === 'undefined' || window.top !== window || /^\/(tv|hote)/.test(location.pathname)) return D;

  var L = 0, H = 0, regles = null, style = null, W = {}, html = document.documentElement;
  function vrai(n) { return W[n] ? W[n].call(window) : window[n]; }
  function propre(objet, nom, faire) { var d = Object.getOwnPropertyDescriptor(objet, nom); if (!d || !d.get || !d.configurable) return null; Object.defineProperty(objet, nom, { configurable: true, enumerable: d.enumerable, set: d.set, get: function () { return faire.call(this, d.get); } }); return d.get; }
  function detourner() {
    W.innerWidth = propre(window, 'innerWidth', function (g) { return D.sens ? H : g.call(window); }); W.innerHeight = propre(window, 'innerHeight', function (g) { return D.sens ? L : g.call(window); });
    ['scrollY', 'pageYOffset'].forEach(function (n) { propre(window, n, function (g) { return D.sens ? document.body.scrollTop : g.call(window); }); });
    var aller = window.scrollTo; window.scrollTo = function (x, y) { if (D.sens) document.body.scrollTop = typeof x === 'object' ? x.top : y; else aller.apply(window, arguments); };
    var M = MouseEvent.prototype, X = Object.getOwnPropertyDescriptor(M, 'clientX').get, Y = Object.getOwnPropertyDescriptor(M, 'clientY').get;
    propre(M, 'clientX', function () { return D.sens ? point(X.call(this), Y.call(this), D.sens, L, H)[0] : X.call(this); }); propre(M, 'clientY', function () { return D.sens ? point(X.call(this), Y.call(this), D.sens, L, H)[1] : Y.call(this); });
    var cadre = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { var r = cadre.call(this); if (!D.sens) return r; var b = boite(r, D.sens, L, H); return new DOMRect(b[0], b[1], b[2], b[3]); };
  }
  function relever() { // les règles à traduire, avec leur texte d'origine
    var l = []; function voir(rs) { [].forEach.call(rs, function (r) {
      if (r.media && r.media.mediaText && media(r.media.mediaText) !== r.media.mediaText) l.push({ m: r.media, t: r.media.mediaText });
      if (r.style && /\d[dsl]?v[wh]\b|safe-area-inset/.test(r.style.cssText)) l.push({ s: r.style, t: r.style.cssText }); if (r.cssRules) voir(r.cssRules); }); }
    [].forEach.call(document.styleSheets, function (f) { try { voir(f.cssRules); } catch (e) { /* feuille d'ailleurs */ } }); return l;
  }
  function voulu() {
    var a = window.orientation === undefined ? (screen.orientation || {}).angle : window.orientation; if (a === 270) a = -90;
    if (a !== 90 && a !== -90 || Math.min(screen.width, screen.height) > 600 || vrai('innerWidth') <= vrai('innerHeight')) return 0;
    var f = document.activeElement; return document.querySelector(LIBRES) || f && f.matches && f.matches(SAISIE) ? 0 : a;
  }
  function suivre(e) {
    if (!document.body) return; var s = voulu(), l = vrai('innerWidth'), k = vrai('innerHeight'); if (s === D.sens && (!s || l === L && k === H)) return;
    var haut = D.sens ? document.body.scrollTop : window.scrollY, tourne = s !== D.sens; L = l; H = k; D.sens = s;
    if (tourne) { regles = regles || relever(); regles.forEach(function (r) { if (r.m) r.m.mediaText = s ? media(r.t) : r.t; else r.s.cssText = s ? traduire(r.t, s) : r.t; }); }
    if (!style) { style = document.createElement('style'); document.head.appendChild(style); }
    style.textContent = s ? 'html.droit { overflow: hidden; height: 100%; } html.droit body { position: fixed; top: 0; left: 0; width: ' + H + 'px; height: ' + L + 'px; min-height: 0; overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; transform-origin: 0 0; transform: ' + (s === 90 ? 'translate(0, ' + H + 'px) rotate(-90deg)' : 'translate(' + L + 'px, 0) rotate(90deg)') + '; }' : '';
    html.classList.toggle('droit', !!s); if (tourne) window.scrollTo(0, haut);
    if (!e || e.type !== 'resize') window.dispatchEvent(new Event('resize')); // les scènes reprennent leurs mesures
  }
  function plusTard() { suivre(); setTimeout(suivre, 120); setTimeout(suivre, 500); } // l'iPhone annonce parfois sa nouvelle taille après coup
  try { detourner(); } catch (e) { return D; } // sans ces détours, le doigt viserait à côté : mieux vaut laisser basculer
  window.addEventListener('resize', suivre, true); window.addEventListener('orientationchange', plusTard, true);
  document.addEventListener('focusin', function () { suivre(); }); document.addEventListener('focusout', function () { setTimeout(suivre, 60); });
  new MutationObserver(function () { suivre(); }).observe(document.getElementById('app'), { childList: true }); suivre();
  return D;
})();
if (typeof module !== 'undefined') module.exports = Droit;
