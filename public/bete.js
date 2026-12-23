// Dessine la Bête à partir de ses gènes. Chaque mutation change un gène : elle ne ressemble jamais longtemps à elle-même.
function dessinerBete(g) {
  var a = g.graine || 1, alea = function () { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (var z = 0; z < 5; z++) alea();
  var teinte = g.teinte, corps = 'hsl(' + teinte + ',88%,64%)', sombre = 'hsl(' + teinte + ',62%,42%)', clair = 'hsl(' + ((teinte + 40) % 360) + ',90%,76%)';
  var ph = [alea() * 6, alea() * 6, alea() * 6], s = '', i, t;
  var rayon = function (x) { return 82 + 7 * Math.sin(2 * x + ph[0]) + 5 * Math.sin(3 * x + ph[1]) + 3 * Math.sin(5 * x + ph[2]); };
  var pt = function (x, r) { return [Math.cos(x) * r, Math.sin(x) * r * 0.94]; };
  for (i = 0; i < g.tentacules; i++) {
    t = Math.PI * (0.12 + 0.76 * (g.tentacules === 1 ? 0.5 : i / (g.tentacules - 1)));
    var p = pt(t, 66), q = pt(t + (i % 2 ? 0.22 : -0.22), 122), b = pt(t + (i % 2 ? -0.1 : 0.1), 138);
    s += '<path class="b-tentacule" style="animation-delay:-' + (i * 0.6) + 's" d="M' + p + ' Q' + q + ' ' + b + '" stroke="' + sombre + '" stroke-width="17" stroke-linecap="round" fill="none"/>';
  }
  for (i = 0; i < g.piquants; i++) {
    t = Math.PI * (1.06 + 0.88 * (i + 0.5) / g.piquants);
    var u = pt(t - 0.09, 74), v = pt(t + 0.09, 74), w = pt(t, 108);
    s += '<path d="M' + u + ' L' + w + ' L' + v + 'Z" fill="' + sombre + '"/>';
  }
  for (i = 0; i < g.cornes; i++) {
    t = Math.PI * (1.5 + (g.cornes === 1 ? 0 : (i / (g.cornes - 1) - 0.5) * 0.62));
    var c1 = pt(t - 0.14, 74), c2 = pt(t + 0.14, 74), c3 = pt(t + (t < Math.PI * 1.5 ? -0.12 : 0.12), 128);
    s += '<path d="M' + c1 + ' Q' + pt(t, 104) + ' ' + c3 + ' Q' + pt(t + 0.1, 96) + ' ' + c2 + 'Z" fill="#f6efdc"/>';
  }
  var d = '';
  for (i = 0; i <= 48; i++) { t = i / 48 * Math.PI * 2; d += (i ? 'L' : 'M') + pt(t, rayon(t)).map(function (x) { return x.toFixed(1); }).join(' '); }
  s += '<path d="' + d + 'Z" fill="' + corps + '"/>';
  for (i = 0; i < g.taches; i++) { t = alea() * 6.28; var r = 46 + alea() * 22, e = pt(t, r); s += '<circle cx="' + e[0].toFixed(1) + '" cy="' + e[1].toFixed(1) + '" r="' + (5 + alea() * 7).toFixed(1) + '" fill="' + clair + '" opacity=".75"/>'; }
  // yeux : un seul grand, ou une grappe
  var yeux = [[[0, -14, 30]], [[-26, -14, 21], [26, -14, 21]], [[-34, -8, 17], [34, -8, 17], [0, -30, 20]], [[-36, -4, 15], [36, -4, 15], [-13, -28, 16], [17, -28, 16]],
    [[-40, -2, 13], [40, -2, 13], [-22, -30, 14], [22, -30, 14], [0, -6, 17]], [[-42, 0, 12], [42, 0, 12], [-28, -28, 13], [28, -28, 13], [0, -40, 12], [0, -9, 17]],
    [[-44, 2, 11], [44, 2, 11], [-34, -24, 12], [34, -24, 12], [-12, -42, 11], [13, -42, 11], [0, -10, 18]]][Math.max(1, Math.min(7, g.yeux)) - 1];
  yeux.forEach(function (o, k) {
    s += '<g class="b-oeil" style="animation-delay:-' + (k * 0.37) + 's;transform-origin:' + o[0] + 'px ' + o[1] + 'px"><circle cx="' + o[0] + '" cy="' + o[1] + '" r="' + o[2] + '" fill="#f6efdc"/><circle class="b-pupille" cx="' + o[0] + '" cy="' + o[1] + '" r="' + (o[2] * 0.5) + '" fill="#10231f"/></g>';
  });
  s += '<path d="M-38 30 Q0 72 38 30 Q0 44 -38 30Z" fill="#10231f"/>';
  for (i = 0; i < g.dents; i++) { var x = -26 + 52 * (g.dents === 1 ? 0.5 : i / (g.dents - 1)), y = 37 - Math.abs(x) * 0.1; s += '<path d="M' + (x - 4) + ' ' + (y - 2) + ' L' + x + ' ' + (y + 9) + ' L' + (x + 4) + ' ' + (y - 2) + 'Z" fill="#f6efdc"/>'; }
  return '<svg class="bete" viewBox="-150 -140 300 290" role="img" aria-label="La Bête"><g class="b-corps">' + s + '</g></svg>';
}
