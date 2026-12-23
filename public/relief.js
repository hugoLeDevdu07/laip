// Le plateau en relief : une colline en terrasses, un chemin qui monte en spirale jusqu'à la Bête.
// Pas de WebGL : la perspective est calculée une fois, puis dessinée avec le même SVG que le plateau plat. Une télé qui affiche l'un affiche l'autre.
// Le plateau reste en relief toute la partie. Si l'écran ne suit pas, Relief.surveiller l'allège : plus de caméra qui glisse ni de petits mouvements.
var Relief = (function () {
  var ANGLE = 52 * Math.PI / 180, S = Math.sin(ANGLE), C = Math.cos(ANGLE), LOIN = 2300, HAUT = 150, CX = 800, CY = 470, cle = 'laip-leger';
  var force = /[?&]plat\b/.test(location.search), lent = false;
  try { lent = sessionStorage.getItem(cle) === '1'; } catch (e) { /* navigation privée */ }

  // Un point du monde (x à droite, z vers nous, y en haut) devient un point de l'écran et une échelle.
  function voir(x, y, z) { var f = LOIN / (LOIN - z * C - y * S); return [CX + x * f, CY + (z * S - y * C) * f, f]; }
  function rayons(k) { return [255 + 455 * k, 215 + 275 * k]; } // k : 1 au bord, 0 au cœur
  function altitude(k) { return HAUT * (1 - k); }
  function geometrie(n) {
    var tours = n < 30 ? 1.35 : n < 50 ? 1.9 : 2.5, N = 1500, m = [], long = [0], out = [], i, j = 0, k, a, r;
    for (i = 0; i <= N; i++) {
      k = 1 - i / N; a = Math.PI * 0.75 + (i / N) * tours * 2 * Math.PI; r = rayons(k); m.push([Math.cos(a) * r[0], altitude(k), Math.sin(a) * r[1]]);
      if (i) long.push(long[i - 1] + Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1], m[i][2] - m[i - 1][2]));
    }
    for (i = 0; i <= n; i++) { var but = long[N] * i / n; while (j < N && long[j] < but) j++; out.push(voir(m[j][0], m[j][1], m[j][2])); }
    out.pas = long[N] / n; out.coeur = voir(0, HAUT, 0); out.relief = true; return out;
  }
  function ombrer(c, x) { // c en #rrggbb, x de -1 (noir) à 1 (blanc)
    var n = parseInt(c.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255].map(function (y) { return Math.round(x < 0 ? y * (1 + x) : y + (255 - y) * x); }); return 'rgb(' + v + ')';
  }
  function ellipse(el, parent, k, y, attr) { // une terrasse de la colline : la projection d'une ellipse à plat est presque une ellipse, on la trace point par point
    var r = rayons(k), d = '', i, p; for (i = 0; i < 72; i++) { p = voir(Math.cos(i / 72 * 6.2832) * r[0], y, Math.sin(i / 72 * 6.2832) * r[1]); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
    attr.d = d + 'Z'; return el('path', attr, parent);
  }
  // La colline, du bas vers le haut : chaque terrasse a sa tranche sombre et son dessus clair.
  function colline(el, g) {
    var N = 6, i; ellipse(el, g, 1.2, -95, { fill: '#050d0b', opacity: 0.55 });
    for (i = 0; i <= 5; i++) ellipse(el, g, 1.16, -70 + i * 11, { fill: '#0c1c18' });
    for (i = 0; i <= N; i++) {
      var k = 1.16 - i / N * 1.1, y = altitude(Math.min(1, k)) - 14, ton = ['#17342d', '#1a3b33', '#1d423a', '#214a41', '#255248', '#295a4f', '#2f6659'][i];
      ellipse(el, g, k, y - 10, { fill: '#0d211c' }); ellipse(el, g, k, y, { fill: ton });
    }
  }
  // Une case : un socle rond et épais. Renvoie le dessus, dont la couleur change avec le plateau.
  function pave(el, g, r, f) {
    var rx = r * f, ry = rx * S, e = 17 * f, d = 'M' + -rx + ' 0 A' + rx + ' ' + ry + ' 0 0 0 ' + rx + ' 0 L' + rx + ' ' + e + ' A' + rx + ' ' + ry + ' 0 0 1 ' + -rx + ' ' + e + ' Z';
    el('ellipse', { cx: 0, cy: e + 7 * f, rx: rx * 1.1, ry: ry * 1.1, fill: '#06110e', opacity: 0.45 }, g);
    var flanc = el('path', { d: d }, g), dessus = el('ellipse', { rx: rx, ry: ry, 'class': 'case' }, g); el('ellipse', { rx: rx * 0.86, ry: ry * 0.86, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.35, 'stroke-width': 2.5 * f }, g);
    return { teindre: function (c) { flanc.setAttribute('fill', ombrer(c, -0.45)); dessus.setAttribute('fill', c); } };
  }
  // Compte les images pendant que la caméra bouge. Trois mesures lentes de suite : le plateau s'allège, toujours en relief.
  function surveiller(alleger) {
    var mesures = 0, vivant = !lent;
    return { mesurer: function () {
      if (!vivant || document.hidden || !window.requestAnimationFrame) return; var n = 0, t0 = performance.now();
      (function pas() { if (!vivant) return; n++; var t = performance.now() - t0; if (t < 900) return requestAnimationFrame(pas); mesures = n / t * 1000 < 18 ? mesures + 1 : 0; if (mesures >= 3) { vivant = false; lent = true; try { sessionStorage.setItem(cle, '1'); } catch (e) { /* tant pis */ } alleger(); } })();
    }, fin: function () { vivant = false; } };
  }
  return { geometrie: geometrie, colline: colline, pave: pave, ombrer: ombrer, surveiller: surveiller, aplati: S, possible: function (s) { return s.options.relief !== false && !force; }, leger: function () { return lent; } };
})();
