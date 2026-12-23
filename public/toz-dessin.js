// Grillé !, les dessins : les guimauves (une par joueur, de plus en plus cuites), le feu et l'image d'entrée.
var TozDessin = (function () {
  var TONS = [[0, [255, 246, 230]], [0.35, [246, 205, 132]], [0.65, [196, 118, 52]], [0.85, [96, 52, 30]], [1, [44, 28, 24]]];
  function couleur(c, k) { // c : cuisson de 0 (crue) à 1 (carbonisée) ; k assombrit
    for (var i = 1; i < TONS.length; i++) if (c <= TONS[i][0]) { var a = TONS[i - 1], b = TONS[i], u = (c - a[0]) / (b[0] - a[0]); return 'rgb(' + a[1].map(function (x, n) { return Math.round((x + (b[1][n] - x) * u) * (k || 1)); }).join(',') + ')'; }
    return 'rgb(44,28,24)';
  }
  function flammes(p) { // trois langues de feu, animées en CSS (tz-flamme)
    return '<g class="tz-flamme f1"><path d="M0 0 C-34 -4 -38 -34 -20 -54 C-20 -42 -12 -38 -8 -44 C-12 -66 2 -82 10 -96 C10 -72 34 -60 32 -28 C31 -10 18 0 0 0Z" fill="' + (p || '#e2362f') + '"/></g><g class="tz-flamme f2"><path d="M0 0 C-22 -2 -26 -24 -12 -40 C-10 -32 -4 -32 -2 -38 C-4 -52 4 -60 8 -70 C10 -52 24 -42 22 -20 C21 -6 12 0 0 0Z" fill="#ff8a35"/></g><g class="tz-flamme f3"><path d="M0 0 C-12 0 -15 -14 -6 -24 C-2 -20 2 -26 3 -40 C12 -30 14 -18 12 -10 C11 -3 6 0 0 0Z" fill="#ffe27a"/></g>';
  }
  function feu(classe) { var e = h('div.' + (classe || 'tz-feu'), { 'aria-hidden': 'true' }); e.innerHTML = '<svg viewBox="-60 -100 120 116"><ellipse cx="0" cy="8" rx="52" ry="8" fill="#ff6a4d" opacity=".25"/><g stroke-linecap="round" stroke-width="12"><path d="M-36 10 L30 -4" stroke="#4a2a1c"/><path d="M36 10 L-30 -4" stroke="#6b3d26"/></g>' + flammes() + '</svg>'; return e; }
  function guimauve(j) { return h('span.tz-gui', { style: '--g:' + couleur(j.cuisson || 0) + ';--o:' + couleur(j.cuisson || 0, 0.72) + ';--c:' + j.couleur }, h('span', {}, j.emoji)); }

  function affiche() {
    var s = '<defs><linearGradient id="tz-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1030"/><stop offset=".6" stop-color="#3b1c4a"/><stop offset="1" stop-color="#8a2f3c"/></linearGradient><radialGradient id="tz-lueur"><stop offset="0" stop-color="#ffd98a" stop-opacity=".95"/><stop offset=".35" stop-color="#ff7a3d" stop-opacity=".6"/><stop offset="1" stop-color="#ff5a3d" stop-opacity="0"/></radialGradient></defs><rect width="320" height="150" fill="url(#tz-ciel)"/>', i, a = 7;
    function R() { a = a * 16807 % 2147483647; return a / 2147483647; }
    for (i = 0; i < 36; i++) s += '<circle cx="' + (R() * 320).toFixed(0) + '" cy="' + (R() * 62).toFixed(0) + '" r="' + (0.4 + R()).toFixed(1) + '" fill="#fff4d6" opacity="' + (0.3 + R() * 0.6).toFixed(2) + '"/>';
    function sapin(x, y, k, c) { return '<path transform="translate(' + x + ' ' + y + ') scale(' + k + ')" d="M0 -60 L14 -36 H7 L20 -16 H10 L25 6 H-25 L-10 -16 H-20 L-7 -36 H-14Z" fill="' + c + '"/>'; }
    [[8, 1.1], [44, 0.8], [76, 1], [112, 0.65], [206, 0.7], [240, 1], [276, 0.8], [312, 1.15]].forEach(function (t) { s += sapin(t[0], 108, t[1], '#1c1433'); });
    s += '<circle cx="160" cy="104" r="120" fill="url(#tz-lueur)"/><path d="M0 116 Q80 102 160 110 T320 114 V150 H0Z" fill="#1a0f22"/><ellipse cx="160" cy="130" rx="86" ry="13" fill="#ff7a3d" opacity=".38"/>';
    for (i = 0; i < 9; i++) { var t = i / 8 * Math.PI; s += '<ellipse cx="' + (160 - Math.cos(t) * 46).toFixed(1) + '" cy="' + (129 + Math.sin(t) * 9).toFixed(1) + '" rx="8" ry="5.5" fill="' + (i % 2 ? '#5a4460' : '#463350') + '"/>'; }
    s += '<g stroke-linecap="round" stroke-width="10"><path d="M132 131 L184 121" stroke="#6b3d26"/><path d="M188 131 L136 121" stroke="#8a5232"/></g><g transform="translate(158 124) scale(1.02)">' + flammes() + '</g>';
    // une guimauve au bout de sa pique : corps cuit d'un côté, visage au choix
    function gui(x, y, r, k, c1, c2, pique, visage) {
      return '<path d="M' + pique[0] + ' ' + pique[1] + ' L' + x + ' ' + y + '" stroke="#2a1410" stroke-width="7" stroke-linecap="round"/><path d="M' + pique[0] + ' ' + pique[1] + ' L' + x + ' ' + y + '" stroke="#b97a45" stroke-width="3.6" stroke-linecap="round"/><g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + k + ')"><rect x="-23" y="-21" width="46" height="42" rx="13" fill="' + c1 + '" stroke="#2a1410" stroke-width="3"/><path d="M-21.5 7 Q0 13 21.5 7 V9 Q21.5 19.5 10 19.5 H-10 Q-21.5 19.5 -21.5 9Z" fill="' + c2 + '"/><path d="M-13 -15 Q-4 -18.5 6 -16.5" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55" fill="none"/>' + visage + '</g>';
    }
    var n = '#2a1410', oeil = function (x, r) { return '<circle cx="' + x + '" cy="-3" r="' + r + '" fill="#fff" stroke="' + n + '" stroke-width="2"/><circle cx="' + (x + 1.2) + '" cy="-2" r="2.6" fill="' + n + '"/>'; };
    s += gui(74, 78, -10, 1.12, '#fff6e6', '#f6cd84', [-8, 128], oeil(-8.5, 6) + oeil(8.5, 6) + '<ellipse cx="0" cy="10" rx="4.5" ry="5.5" fill="' + n + '"/><path d="M-15 -13 L-6 -15M15 -13 L6 -15" stroke="' + n + '" stroke-width="2.4" stroke-linecap="round"/>');
    s += gui(247, 74, 12, 1.12, '#f0b35e', '#b5642c', [330, 122], '<path d="M-14 -3 Q-8.5 -9 -3 -3M3 -3 Q8.5 -9 14 -3" stroke="' + n + '" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M-10 4 Q0 7 10 4 Q8 15 0 15 Q-8 15 -10 4Z" fill="' + n + '"/><path d="M-4 13 Q0 9 5 12.5 Q0 16 -4 13Z" fill="#ff6a4d"/><circle cx="-16" cy="4" r="3.4" fill="#ff6a4d" opacity=".6"/><circle cx="16" cy="4" r="3.4" fill="#ff6a4d" opacity=".6"/>');
    s += gui(160, 34, 3, 1.06, '#4b2c20', '#241613', [196, -14], '<g fill="#ffe27a"><path d="M-15 -7 L-4 -2.5 Q-6 3 -11 2 Q-15 0 -15 -7ZM15 -7 L4 -2.5 Q6 3 11 2 Q15 0 15 -7Z"/></g><path d="M-9 9 Q2 13 11 5" stroke="#ffe27a" stroke-width="3" stroke-linecap="round" fill="none"/>');
    s += '<g fill="none" stroke="#e9dff0" stroke-width="3" stroke-linecap="round" opacity=".5"><path d="M140 10 q-6 -6 0 -12M176 6 q-5 -5 1 -10"/></g>';
    for (i = 0; i < 16; i++) s += '<circle cx="' + (116 + R() * 92).toFixed(0) + '" cy="' + (20 + R() * 86).toFixed(0) + '" r="' + (0.8 + R() * 1.5).toFixed(1) + '" fill="#ffd98a" opacity=".9"/>';
    return '<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Grillé !">' + s + '</svg>';
  }
  return { guimauve: guimauve, feu: feu, affiche: affiche, couleur: couleur };
})();
