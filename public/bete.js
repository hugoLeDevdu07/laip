// Dessine la Bête : ses gènes, qui restent ; son stade, qui change sa taille et ses attributs ; et sa folie du moment, un déguisement qui ne dure que jusqu'à la règle suivante.
function dessinerBete(g) {
  var a = g.graine || 1, alea = function () { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (var z = 0; z < 5; z++) alea();
  var F = g.folie || '', age = g.stade === undefined ? 3 : g.stade, OS = '#f6efdc', NUIT = '#10231f';
  var teinte = F === 'cristal' ? 190 : F === 'fantome' ? 205 : g.teinte, sat = F === 'fantome' ? 60 : 88, lum = F === 'fantome' ? 88 : F === 'cristal' ? 74 : 64, corps = 'hsl(' + teinte + ',' + sat + '%,' + lum + '%)', sombre = 'hsl(' + teinte + ',' + sat * 0.7 + '%,' + (lum - 22) + '%)', clair = 'hsl(' + ((teinte + 40) % 360) + ',90%,76%)';
  var ph = [alea() * 6, alea() * 6, alea() * 6], s = '', i, t;
  var rayon = function (x) { return F === 'ballon' ? 96 : 82 + 7 * Math.sin(2 * x + ph[0]) + 5 * Math.sin(3 * x + ph[1]) + 3 * Math.sin(5 * x + ph[2]); };
  var pt = function (x, r) { return [Math.cos(x) * r, Math.sin(x) * r * 0.94]; };
  function trace(d, fond, plus) { s += '<path d="' + d + '" fill="' + fond + '"' + (plus || '') + '/>'; }
  function trait(d, c, w, plus) { s += '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (plus || '') + '/>'; }
  function rond(x, y, r, c, plus) { s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + c + '"' + (plus || '') + '/>'; }

  // Derrière le corps
  if (age >= 8) { // Cauchemar : une ombre à pointes la suit partout
    var om = ''; for (i = 0; i <= 44; i++) { t = i / 44 * 6.283; om += (i ? 'L' : 'M') + pt(t, i % 2 ? 134 : 108 + 6 * Math.sin(i)).map(function (x) { return x.toFixed(1); }).join(' '); }
    trace(om + 'Z', age >= 9 ? '#4a2a8f' : '#5d1230', ' class="b-ombre" opacity=".85"');
  }
  if (age >= 6) for (i = 0; i < 12; i++) { t = i / 12 * 6.283; trait('M' + pt(t, 112) + ' L' + pt(t, i % 2 ? 128 : 140), '#ffc94d', 6, ' class="b-rayon" style="animation-delay:-' + i * 0.2 + 's"'); }
  if (F === 'ailes') [-1, 1].forEach(function (c) { s += '<g class="b-aile" style="--c:' + c + '">'; trace('M' + c * 50 + ' -20 Q' + c * 90 + ' -130 ' + c * 190 + ' -120 Q' + c * 164 + ' -76 ' + c * 182 + ' -40 Q' + c * 146 + ' -40 ' + c * 144 + ' -2 Q' + c * 108 + ' -12 ' + c * 56 + ' 30Z', sombre, ' stroke="' + NUIT + '" stroke-width="3"'); s += '</g>'; });
  if (age >= 3 && F !== 'ballon') { trait('M58 50 Q120 74 118 22 Q116 -4 132 -14', sombre, 13, ' class="b-queue"'); trace('M120 -10 L142 -38 L148 -6Z', sombre, ' class="b-queue"'); }
  var feu = g.flammes || 0; for (i = 0; i < feu; i++) { // une crinière de flammes
    t = Math.PI * (1.12 + 0.76 * (feu === 1 ? 0.5 : i / (feu - 1))); var f = pt(t, 72), X = f[0], Y = f[1];
    s += '<g class="b-flamme" style="transform-origin:' + X.toFixed(1) + 'px ' + Y.toFixed(1) + 'px;animation-delay:-' + i * 0.23 + 's">';
    trace('M' + (X - 17) + ' ' + Y + ' Q' + (X - 21) + ' ' + (Y - 34) + ' ' + (X - 3) + ' ' + (Y - 64) + ' Q' + (X + 1) + ' ' + (Y - 42) + ' ' + (X + 11) + ' ' + (Y - 47) + ' Q' + (X + 23) + ' ' + (Y - 20) + ' ' + (X + 17) + ' ' + Y + 'Z', '#ff6a2b'); trace('M' + (X - 9) + ' ' + Y + ' Q' + (X - 9) + ' ' + (Y - 24) + ' ' + X + ' ' + (Y - 42) + ' Q' + (X + 12) + ' ' + (Y - 20) + ' ' + (X + 9) + ' ' + Y + 'Z', '#ffd45e'); s += '</g>';
  }
  if (age >= 7) [-1, 1].forEach(function (c) { [[62, -46, 128, -92], [76, -22, 150, -52], [80, 6, 150, -6]].forEach(function (q) { trace('M' + c * q[0] + ' ' + (q[1] - 11) + ' Q' + c * (q[2] - 26) + ' ' + (q[3] + 2) + ' ' + c * q[2] + ' ' + q[3] + ' Q' + c * (q[2] - 24) + ' ' + (q[3] + 24) + ' ' + c * q[0] + ' ' + (q[1] + 13) + 'Z', OS, ' stroke="' + NUIT + '" stroke-width="3" stroke-linejoin="round"'); }); });
  if (age >= 9) trait('M-138 34 A142 72 -12 0 1 138 -24', '#ffc94d', 9, ' opacity=".9"');
  if (age >= 4) [-1, 1].forEach(function (c) { trace('M' + c * 70 + ' -34 L' + c * 116 + ' -44 L' + c * 98 + ' -20 L' + c * 118 + ' -6 L' + c * 76 + ' 6Z', clair, ' stroke="' + sombre + '" stroke-width="4" stroke-linejoin="round"'); });
  if (F === 'ballon') trait('M0 92 Q18 112 0 126 Q-16 138 4 148', OS, 4);
  else for (i = 0; i < g.tentacules; i++) {
    t = Math.PI * (0.12 + 0.76 * (g.tentacules === 1 ? 0.5 : i / (g.tentacules - 1)));
    var p = pt(t, 66), q = pt(t + (i % 2 ? 0.22 : -0.22), 122), b = pt(t + (i % 2 ? -0.1 : 0.1), 138);
    trait('M' + p + ' Q' + q + ' ' + b, sombre, 17, ' class="b-tentacule" style="animation-delay:-' + (i * 0.6) + 's"');
  }
  for (i = 0; i < g.piquants; i++) { t = Math.PI * (1.06 + 0.88 * (i + 0.5) / g.piquants); trace('M' + pt(t - 0.09, 74) + ' L' + pt(t, 108) + ' L' + pt(t + 0.09, 74) + 'Z', sombre); }
  if (F !== 'champignon' && F !== 'volcan') for (i = 0; i < g.cornes; i++) {
    t = Math.PI * (1.5 + (g.cornes === 1 ? 0 : (i / (g.cornes - 1) - 0.5) * 0.62));
    trace('M' + pt(t - 0.14, 74) + ' Q' + pt(t, 104) + ' ' + pt(t + (t < Math.PI * 1.5 ? -0.12 : 0.12), 128) + ' Q' + pt(t + 0.1, 96) + ' ' + pt(t + 0.14, 74) + 'Z', OS);
  }
  if (age === 1 && !g.cornes) trait('M-4 -74 Q-16 -98 -4 -108 M2 -74 Q4 -100 18 -104', sombre, 6);

  // Le corps
  var d = '', N = F === 'cristal' ? 9 : 48; for (i = 0; i <= N; i++) { t = i / N * Math.PI * 2; d += (i ? 'L' : 'M') + pt(t, rayon(t)).map(function (x) { return x.toFixed(1); }).join(' '); }
  trace(d + 'Z', corps);
  if (F === 'cristal') for (i = 0; i < 9; i++) { t = i / 9 * 6.283; trace('M' + pt(t, rayon(t)) + ' L' + pt(t + 0.698, rayon(t + 0.698)) + ' L0 0Z', i % 2 ? '#fff' : sombre, ' opacity="' + (0.12 + (i % 3) * 0.1) + '"'); }
  if (F === 'ballon') s += '<ellipse cx="-44" cy="-50" rx="12" ry="22" transform="rotate(38 -44 -50)" fill="#fff" opacity=".6"/>';
  for (i = 0; i < g.taches; i++) { t = alea() * 6.28; var e = pt(t, 46 + alea() * 22); rond(e[0], e[1], 5 + alea() * 7, clair, ' opacity=".75"'); }
  if (age >= 5 || F === 'volcan') { trait('M-70 -20 L-54 -4 L-62 14 L-46 34 M68 -30 L54 -10 L66 8 L50 30', '#ffb02e', 5, ' class="b-lave"'); }
  if (age >= 9 && F !== 'cristal') for (i = 0; i < 26; i++) { t = i * 2.4; var c = pt(t, 12 + 62 * Math.sqrt(i / 26)); trace('M' + (c[0] - 4) + ' ' + c[1] + ' L' + c[0] + ' ' + (c[1] - 1.2) + ' L' + (c[0] + 4) + ' ' + c[1] + ' L' + c[0] + ' ' + (c[1] + 1.2) + 'Z M' + c[0] + ' ' + (c[1] - 4) + ' L' + (c[0] + 1.2) + ' ' + c[1] + ' L' + c[0] + ' ' + (c[1] + 4) + ' L' + (c[0] - 1.2) + ' ' + c[1] + 'Z', '#fff', ' class="b-lave" style="animation-delay:-' + (i % 7) * 0.4 + 's"'); }
  if (age < 2) { rond(-52, 20, 11, '#ff8fa3', ' opacity=".7"'); rond(52, 20, 11, '#ff8fa3', ' opacity=".7"'); }

  // Les yeux : un seul grand, ou une grappe
  var yeux = [[[0, -14, 30]], [[-26, -14, 21], [26, -14, 21]], [[-34, -8, 17], [34, -8, 17], [0, -30, 20]], [[-36, -4, 15], [36, -4, 15], [-13, -28, 16], [17, -28, 16]],
    [[-40, -2, 13], [40, -2, 13], [-22, -30, 14], [22, -30, 14], [0, -6, 17]], [[-42, 0, 12], [42, 0, 12], [-28, -28, 13], [28, -28, 13], [0, -40, 12], [0, -9, 17]],
    [[-44, 2, 11], [44, 2, 11], [-34, -24, 12], [34, -24, 12], [-12, -42, 11], [13, -42, 11], [0, -10, 18]]][Math.max(1, Math.min(7, g.yeux)) - 1];
  if (F === 'cyclope') yeux = [[0, -20, 46]];
  if (F === 'mille') yeux = [[0, -12, 17], [-34, -14, 12], [34, -14, 12], [-18, -40, 11], [18, -40, 11], [-54, -36, 8], [54, -36, 8], [-62, 0, 9], [62, 0, 9], [0, -62, 9], [-36, -58, 7], [36, -58, 7], [-52, 28, 8], [52, 28, 8], [-20, 66, 6], [20, 66, 6]];
  yeux.forEach(function (o, k) {
    s += '<g class="b-oeil" style="animation-delay:-' + (k * 0.37) + 's;transform-origin:' + o[0] + 'px ' + o[1] + 'px"><circle cx="' + o[0] + '" cy="' + o[1] + '" r="' + o[2] + '" fill="' + OS + '"/><circle class="b-pupille" cx="' + o[0] + '" cy="' + o[1] + '" r="' + (o[2] * 0.5) + '" fill="' + (age >= 8 ? '#d6123c' : NUIT) + '"/>' + (age >= 8 ? '<ellipse class="b-pupille" cx="' + o[0] + '" cy="' + o[1] + '" rx="' + (o[2] * 0.13).toFixed(1) + '" ry="' + (o[2] * 0.46).toFixed(1) + '" fill="' + NUIT + '"/>' : '') + '</g>';
  });
  if (age >= 2 && F !== 'mille') { var h = Math.min.apply(null, yeux.map(function (o) { return o[1] - o[2]; })) - 3; trait('M-40 ' + (h - 9) + ' L-9 ' + (h + 3) + ' M40 ' + (h - 9) + ' L9 ' + (h + 3), NUIT, 8); }

  // La bouche
  trace('M-38 30 Q0 72 38 30 Q0 44 -38 30Z', NUIT);
  for (i = 0; i < g.dents; i++) { var x = -26 + 52 * (g.dents === 1 ? 0.5 : i / (g.dents - 1)), y = 37 - Math.abs(x) * 0.1; trace('M' + (x - 4) + ' ' + (y - 2) + ' L' + x + ' ' + (y + 9) + ' L' + (x + 4) + ' ' + (y - 2) + 'Z', OS); }
  if (age >= 7) [-1, 1].forEach(function (c) { trace('M' + c * 24 + ' 48 Q' + c * 34 + ' 74 ' + c * 62 + ' 66 Q' + c * 74 + ' 58 ' + c * 76 + ' 36 Q' + c * 62 + ' 54 ' + c * 44 + ' 38Z', OS, ' stroke="' + NUIT + '" stroke-width="3" stroke-linejoin="round"'); });
  if (age === 0 && g.stade !== undefined) { s += '<ellipse cx="0" cy="42" rx="24" ry="15" fill="#7fd8b4"/>'; s += '<circle cx="0" cy="54" r="11" fill="none" stroke="#ffc94d" stroke-width="5"/>'; rond(0, 42, 7, '#ffc94d'); }

  // Sur la tête
  if (F === 'champignon') { trace('M-104 -44 Q-96 -136 0 -138 Q96 -136 104 -44 Q0 -76 -104 -44Z', '#e8402f', ' stroke="' + NUIT + '" stroke-width="3"'); rond(-52, -84, 13, OS); rond(4, -108, 16, OS); rond(56, -80, 11, OS); }
  if (F === 'volcan') { trace('M-52 -62 L-28 -112 L28 -112 L52 -62 Q0 -78 -52 -62Z', '#4a3530'); trace('M-28 -112 Q0 -124 28 -112 L20 -84 L10 -100 L0 -74 L-10 -98 L-20 -86Z', '#ff7a1f'); for (i = 0; i < 5; i++) rond(-20 + i * 10, -112, 6 - i % 2 * 2, i % 2 ? '#ffc94d' : '#ff5a1f', ' class="b-braise" style="--x:' + (i - 2) * 26 + 'px;animation-delay:-' + i * 0.45 + 's"'); }
  if (age >= 6 && F !== 'volcan' && F !== 'champignon') trace('M-34 -72 L-40 -116 L-18 -94 L0 -124 L18 -94 L40 -116 L34 -72 Q0 -82 -34 -72Z', '#ffc94d', ' stroke="' + NUIT + '" stroke-width="4" stroke-linejoin="round"');

  // Autour d'elle
  if (age >= 9) trait('M-138 34 A142 72 -12 0 0 138 -24', '#ffc94d', 9);
  for (i = 0; i < (g.lunes || 0); i++) { t = -0.35 + i * 1.047 + (i % 2 ? 0.2 : 0); var u = pt(t, 146 - (i % 3) * 7), L = 8 + (i * 5) % 7; s += '<g class="b-lune" style="animation-delay:-' + i * 0.9 + 's">'; rond(u[0], u[1], L, ['#e9e2f5', '#ffd9a0', '#b9e6ff'][i % 3], ' stroke="' + NUIT + '" stroke-width="2.5"'); rond(u[0] - L * 0.3, u[1] - L * 0.2, L * 0.25, 'rgba(16,35,31,.3)'); rond(u[0] + L * 0.35, u[1] + L * 0.3, L * 0.18, 'rgba(16,35,31,.3)'); s += '</g>'; }

  // La taille suit l'âge et le chemin fait vers le stade suivant ; la Bête garde toujours les pieds au même endroit.
  var T = [0.72, 0.8, 0.87, 0.93, 1, 1.05, 1.08, 1.11, 1.14, 1.17, 1.2], k = T[age] + (T[age + 1] - T[age]) * (g.avance || 0); if (g.stade === undefined) k = 1; if (F === 'geante') k *= 1.32;
  if (F === 'double') s = '<g transform="translate(-60 24) rotate(-9) scale(.7)">' + s + '</g><g transform="translate(60 24) rotate(9) scale(-.7 .7)">' + s + '</g>';
  if (F === 'envers') s = '<g transform="translate(0 -4) rotate(180)">' + s + '</g>';
  return '<svg class="bete" viewBox="-150 -140 300 290" role="img" aria-label="La Bête"><g class="b-corps' + (F ? ' f-' + F : '') + '"><g transform="translate(0 ' + (138 * (1 - k)).toFixed(1) + ') scale(' + k.toFixed(3) + ')">' + s + '</g></g></svg>';
}
