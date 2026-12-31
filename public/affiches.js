// L'image d'entrée de chaque jeu, dessinée en SVG (320 × 150). Un module peut fournir la sienne : Modules[jeu].affiche().
// Les jeux créés dans l'atelier reçoivent une affiche composée avec leur icône et les couleurs de leur ambiance.
var Affiches = (function () {
  var W = 320, H = 150;
  function alea(g) { var a = g % 2147483646 + 1; return function () { a = (a * 16807) % 2147483647; return a / 2147483647; }; }
  function echapper(t) { return String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function svg(titre, contenu) { return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + echapper(titre) + '">' + contenu + '</svg>'; }
  function degrade(id, stops, radial) { var s = stops.map(function (x) { return '<stop offset="' + x[0] + '" stop-color="' + x[1] + '"' + (x[2] === undefined ? '' : ' stop-opacity="' + x[2] + '"') + '/>'; }).join(''); return radial ? '<radialGradient id="' + id + '"' + radial + '>' + s + '</radialGradient>' : '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' + s + '</linearGradient>'; }

  function pion(x, y, r, c, visage) {
    return '<ellipse cx="' + x + '" cy="' + (y + r * 1.5) + '" rx="' + r * 1.15 + '" ry="' + r * 0.35 + '" fill="#06120f" opacity=".45"/><path d="M' + (x - r) + ' ' + (y + r * 1.5) + ' Q' + (x - r * 0.9) + ' ' + (y + r * 0.2) + ' ' + x + ' ' + (y + r * 0.2) + ' Q' + (x + r * 0.9) + ' ' + (y + r * 0.2) + ' ' + (x + r) + ' ' + (y + r * 1.5) + 'Z" fill="' + c + '"/><circle cx="' + x + '" cy="' + (y - r * 0.25) + '" r="' + r * 0.85 + '" fill="' + c + '"/>' +
      '<circle cx="' + (x - r * 0.3 + visage) + '" cy="' + (y - r * 0.35) + '" r="' + r * 0.16 + '" fill="#10231f"/><circle cx="' + (x + r * 0.3 + visage) + '" cy="' + (y - r * 0.35) + '" r="' + r * 0.16 + '" fill="#10231f"/>';
  }

  function bete(genes) {
    var R = alea(7), s = '<defs>' + degrade('ab-ciel', [[0, '#0a1a2b'], [0.55, '#123f42'], [1, '#1c5a4b']]) + degrade('ab-lueur', [[0, '#ffb25c', 0.95], [0.4, '#ff6a4d', 0.45], [1, '#ff6a4d', 0]], ' cx=".5" cy=".5" r=".5"') + degrade('ab-sol', [[0, '#17463b'], [1, '#0c241f']]) + '</defs><rect width="320" height="150" fill="url(#ab-ciel)"/>', i;
    for (i = 0; i < 34; i++) s += '<circle cx="' + (R() * 320).toFixed(0) + '" cy="' + (R() * 70).toFixed(0) + '" r="' + (0.5 + R() * 0.9).toFixed(1) + '" fill="#f6efdc" opacity="' + (0.3 + R() * 0.6).toFixed(2) + '"/>';
    s += '<circle cx="160" cy="66" r="108" fill="url(#ab-lueur)"/><path d="M0 92 L28 66 L52 84 L84 52 L112 80 L142 74 L178 74 L206 82 L238 48 L268 82 L294 62 L320 88 V150 H0Z" fill="#0d2b2a"/><path d="M0 104 Q80 84 160 92 T320 102 V150 H0Z" fill="url(#ab-sol)"/>';
    s += dessinerBete(genes || { teinte: 14, graine: 5, tentacules: 5, piquants: 5, cornes: 2, taches: 4, yeux: 3, dents: 6 }).replace(/^<svg class="bete" viewBox="[^"]*" role="img" aria-label="[^"]*">/, '<svg x="98" y="4" width="124" height="120" viewBox="-150 -140 300 290">');
    // le chemin de cases passe devant elle
    var C = ['#ffc94a', '#8ec5ff', '#5fb8a5', '#ff9d6e', '#f58fb0', '#b8a4ff', '#a5dc7a', '#6fd3e0'], P = [];
    for (i = 0; i < 13; i++) { var u = i / 12, x = 14 + u * 292, y = 139 - 27 * Math.pow(Math.abs(u - 0.5) * 2, 2) * (u < 0.5 ? 0.8 : 1.15); P.push([x, y, 11.5 - Math.abs(u - 0.5) * 6]); }
    s += '<path d="M' + P.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L') + '" fill="none" stroke="#081915" stroke-width="13" stroke-linejoin="round" opacity=".55"/>';
    P.forEach(function (p, k) { s += '<ellipse cx="' + p[0].toFixed(1) + '" cy="' + (p[1] + 2).toFixed(1) + '" rx="' + p[2].toFixed(1) + '" ry="' + (p[2] * 0.6).toFixed(1) + '" fill="#081915"/><ellipse cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" rx="' + p[2].toFixed(1) + '" ry="' + (p[2] * 0.58).toFixed(1) + '" fill="' + (k === 8 ? '#5b1620' : C[k % 8]) + '"/>'; });
    var g = P[8]; s += '<g stroke="#ff5a5a" stroke-width="2.2" stroke-linecap="round"><path d="M' + (g[0] - 5) + ' ' + (g[1] + 3.5) + ' l4 -7M' + (g[0] - 1) + ' ' + (g[1] + 4) + ' l4 -8M' + (g[0] + 3) + ' ' + (g[1] + 3.5) + ' l4 -7"/></g>';
    return svg('La Bête', s + pion(P[2][0], P[2][1] - 15, 9, '#ffc94a', 1.4) + pion(P[4][0], P[4][1] - 17, 10, '#8ec5ff', 1.4) + pion(P[10][0], P[10][1] - 15, 9, '#d9a6ff', -1.4));
  }

  function blitz() {
    var s = '<defs>' + degrade('az-fond', [[0, '#ffe27a'], [0.45, '#ff9b3d'], [1, '#e2362f']], ' cx=".5" cy=".52" r=".72"') + degrade('az-eclair', [[0, '#fffdf0'], [1, '#ffd23a']]) + '</defs><rect width="320" height="150" fill="url(#az-fond)"/>', i, a, R = alea(21);
    for (i = 0; i < 26; i++) { a = i / 26 * 6.283 + R() * 0.12; var l = 0.045 + R() * 0.05, d = 58 + R() * 18; s += '<path d="M' + (160 + Math.cos(a) * d).toFixed(1) + ' ' + (76 + Math.sin(a) * d * 0.7).toFixed(1) + ' L' + (160 + Math.cos(a - l) * 260).toFixed(1) + ' ' + (76 + Math.sin(a - l) * 260).toFixed(1) + ' L' + (160 + Math.cos(a + l) * 260).toFixed(1) + ' ' + (76 + Math.sin(a + l) * 260).toFixed(1) + 'Z" fill="' + (i % 3 ? '#fff3c4' : '#a3151f') + '" opacity="' + (i % 3 ? 0.35 : 0.28) + '"/>'; }
    // le chronomètre
    s += '<g transform="translate(160 80) rotate(-8)"><rect x="-8" y="-66" width="16" height="13" rx="4" fill="#3a1220"/><rect x="-14" y="-71" width="28" height="9" rx="4.5" fill="#3a1220"/><rect x="34" y="-52" width="13" height="10" rx="4" fill="#3a1220" transform="rotate(42 40 -47)"/><circle r="54" fill="#3a1220"/><circle r="46" fill="#fff8e4"/><path d="M0 0 L0 -46 A46 46 0 0 1 43.7 14.2Z" fill="#ff6a4d" opacity=".35"/>';
    for (i = 0; i < 12; i++) { a = i / 12 * 6.283; s += '<path d="M' + (Math.cos(a) * 41).toFixed(1) + ' ' + (Math.sin(a) * 41).toFixed(1) + ' L' + (Math.cos(a) * (i % 3 ? 37 : 33)).toFixed(1) + ' ' + (Math.sin(a) * (i % 3 ? 37 : 33)).toFixed(1) + '" stroke="#3a1220" stroke-width="' + (i % 3 ? 2 : 4) + '" stroke-linecap="round"/>'; }
    s += '</g><path d="M178 6 L120 86 H154 L132 146 L204 60 H166 L190 6Z" fill="#3a1220" transform="translate(4 4)"/><path d="M178 6 L120 86 H154 L132 146 L204 60 H166 L190 6Z" fill="url(#az-eclair)" stroke="#3a1220" stroke-width="4" stroke-linejoin="round"/>';
    // quatre mains qui se jettent sur le bouton
    [[34, 128, 24, '#8ec5ff', '#ffd9b8'], [40, 26, -28, '#7fd8b4', '#8d5a3c'], [288, 126, 156, '#d9a6ff', '#c98a5e'], [284, 26, 206, '#ffe14d', '#ffcfa8']].forEach(function (m) {
      s += '<g transform="translate(' + m[0] + ' ' + m[1] + ') rotate(' + -m[2] + ')"><rect x="-64" y="-15" width="54" height="30" rx="8" fill="' + m[3] + '" stroke="#3a1220" stroke-width="3.5"/><path d="M-12 -12 H8 Q18 -12 20 -8 H40 Q47 -8 47 -2.5 Q47 3 40 3 H22 Q23 14 10 14 H-12Z" fill="' + m[4] + '" stroke="#3a1220" stroke-width="3.5" stroke-linejoin="round"/><path d="M8 3 H22" stroke="#3a1220" stroke-width="3" stroke-linecap="round"/></g>';
    });
    return svg('Blitz', s);
  }

  function masques() {
    var s = '<defs>' + degrade('am-fond', [[0, '#5b2a7a'], [0.6, '#2a1245'], [1, '#150824']], ' cx=".5" cy=".45" r=".75"') + '<linearGradient id="am-rideau" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#7d1230"/><stop offset=".5" stop-color="#d42a4d"/><stop offset="1" stop-color="#7d1230"/></linearGradient>' + degrade('am-or', [[0, '#ffe9a8'], [1, '#e29a2d']]) + degrade('am-spot', [[0, '#fff2c9', 0.55], [1, '#fff2c9', 0]]) + '</defs><rect width="320" height="150" fill="url(#am-fond)"/>', i, R = alea(12);
    s += '<path d="M160 -14 L64 150 H256Z" fill="url(#am-spot)"/>';
    // des regards dans le noir
    [[66, 58, 5], [92, 34, 4], [250, 40, 4.5], [228, 66, 4], [262, 84, 5], [58, 96, 4.5]].forEach(function (o) { s += '<g fill="#ffe14d"><ellipse cx="' + (o[0] - o[2] * 1.3) + '" cy="' + o[1] + '" rx="' + o[2] + '" ry="' + o[2] * 0.72 + '"/><ellipse cx="' + (o[0] + o[2] * 1.3) + '" cy="' + o[1] + '" rx="' + o[2] + '" ry="' + o[2] * 0.72 + '"/></g><g fill="#150824"><circle cx="' + (o[0] - o[2] * 1.3 + (o[0] < 160 ? 1.6 : -1.6)) + '" cy="' + o[1] + '" r="' + o[2] * 0.45 + '"/><circle cx="' + (o[0] + o[2] * 1.3 + (o[0] < 160 ? 1.6 : -1.6)) + '" cy="' + o[1] + '" r="' + o[2] * 0.45 + '"/></g>'; });
    function masque(x, y, r, k, or, rit) {
      return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + k + ')"><path d="M-36 -40 Q0 -54 36 -40 Q44 10 0 50 Q-44 10 -36 -40Z" fill="#0b0414" opacity=".5" transform="translate(4 6)"/><path d="M-36 -40 Q0 -54 36 -40 Q44 10 0 50 Q-44 10 -36 -40Z" fill="' + (or ? 'url(#am-or)' : '#f3ecff') + '" stroke="#150824" stroke-width="3"/>' +
        (rit ? '<path d="M-25 -12 Q-15 -26 -6 -12 Q-15 -17 -25 -12ZM25 -12 Q15 -26 6 -12 Q15 -17 25 -12Z" fill="#150824" stroke="#150824" stroke-width="3" stroke-linejoin="round"/><path d="M-22 8 Q0 18 22 8 Q14 36 0 36 Q-14 36 -22 8Z" fill="#150824"/><path d="M-15 12.5 Q0 18 15 12.5 L13 18 Q0 23 -13 18Z" fill="#fff"/><circle cx="-23" cy="3" r="5" fill="#ff6a4d" opacity=".6"/><circle cx="23" cy="3" r="5" fill="#ff6a4d" opacity=".6"/>'
          : '<path d="M-26 -18 Q-14 -22 -6 -12 Q-14 -4 -24 -9ZM26 -18 Q14 -22 6 -12 Q14 -4 24 -9Z" fill="#150824"/><path d="M-28 -25 L-8 -20M28 -25 L8 -20" stroke="#150824" stroke-width="3.5" stroke-linecap="round" transform="translate(0 -3)"/><path d="M-17 30 Q0 8 17 30 Q0 20 -17 30Z" fill="#150824" stroke="#150824" stroke-width="3" stroke-linejoin="round"/><path d="M-17 -2 q-5 9 0 12 q5 -3 0 -12Z" fill="#6fd3e0"/>') + '</g>';
    }
    s += masque(191, 80, 13, 1, false, false) + masque(131, 72, -12, 1.14, true, true);
    // le rideau
    var g = 'M0 0 H62 Q58 60 26 100 Q40 130 34 150 H0Z';
    s += '<path d="' + g + '" fill="url(#am-rideau)"/><path d="' + g + '" fill="url(#am-rideau)" transform="translate(320 0) scale(-1 1)"/><g fill="none" stroke="#5a0b22" stroke-width="2.5" opacity=".7"><path d="M20 0 Q22 60 10 98M42 0 Q42 52 20 96M12 104 Q20 128 14 150M300 0 Q298 60 310 98M278 0 Q278 52 300 96M308 104 Q300 128 306 150"/></g><path d="M0 0 H320 V12 ' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return 'Q' + (300 - i * 40) + ' 34 ' + (280 - i * 40) + ' 12'; }).join(' ') + 'Z" fill="#a81c3f" stroke="#5a0b22" stroke-width="2"/><path d="M2 95 Q18 106 32 97M318 95 Q302 106 288 97" stroke="url(#am-or)" stroke-width="6" stroke-linecap="round" fill="none"/>';
    for (i = 0; i < 16; i++) s += '<rect x="' + (70 + R() * 180).toFixed(0) + '" y="' + (18 + R() * 126).toFixed(0) + '" width="4" height="7" rx="1" fill="' + ['#ff6a4d', '#ffe14d', '#7fd8b4', '#8ec5ff'][i % 4] + '" transform="rotate(' + (R() * 60 - 30).toFixed(0) + ' 160 75)" opacity=".85"/>';
    return svg('Masques', s);
  }

  // Une affiche composée : couleurs de l'ambiance, motif tiré du nom, icône au centre.
  function composee(j) {
    var v = {}, nom = j.nom || '', g = 1, i, s; ((Cree.AMBIANCES[j.ambiance] || Cree.AMBIANCES.nuit)[1]).split(';').forEach(function (p) { var k = p.indexOf(':'); v[p.slice(2, k)] = p.slice(k + 1); });
    for (i = 0; i < nom.length; i++) g = (g * 31 + nom.charCodeAt(i)) % 1000003; var R = alea(g), T = [v.ton0, v.ton1, v.ton2, v.ton3], motif = g % 3, id = 'ac' + g;
    s = '<defs>' + degrade(id, [[0, v.surface], [1, v.fond]], ' cx=".5" cy=".5" r=".75"') + '</defs><rect width="320" height="150" fill="url(#' + id + ')"/>';
    if (motif === 0) for (i = 0; i < 18; i++) { var a = i / 18 * 6.283, b = a + 0.17; s += '<path d="M160 75 L' + (160 + Math.cos(a) * 220).toFixed(0) + ' ' + (75 + Math.sin(a) * 220).toFixed(0) + ' L' + (160 + Math.cos(b) * 220).toFixed(0) + ' ' + (75 + Math.sin(b) * 220).toFixed(0) + 'Z" fill="' + T[i % 4] + '" opacity=".5"/>'; }
    if (motif === 1) for (i = 0; i < 5; i++) s += '<path d="M0 ' + (66 + i * 20) + ' Q80 ' + (36 + i * 20 + R() * 26).toFixed(0) + ' 160 ' + (66 + i * 20) + ' T320 ' + (62 + i * 20) + ' V150 H0Z" fill="' + T[i % 4] + '" opacity="' + (0.35 + i * 0.12) + '"/>';
    if (motif === 2) for (i = 0; i < 26; i++) { var x = (R() * 320).toFixed(0), y = (R() * 150).toFixed(0), t = 8 + R() * 20; s += i % 2 ? '<circle cx="' + x + '" cy="' + y + '" r="' + t.toFixed(0) + '" fill="' + T[i % 4] + '" opacity=".5"/>' : '<rect x="' + x + '" y="' + y + '" width="' + (t * 1.6).toFixed(0) + '" height="' + (t * 1.6).toFixed(0) + '" rx="5" fill="' + T[i % 4] + '" opacity=".5" transform="rotate(' + (R() * 90).toFixed(0) + ' ' + x + ' ' + y + ')"/>'; }
    return svg(nom || 'Jeu', s + '<circle cx="160" cy="78" r="53" fill="' + v.fond + '" opacity=".35"/><circle cx="160" cy="75" r="53" fill="' + v.surface + '" stroke="' + v.accent + '" stroke-width="5"/><text x="160" y="77" font-size="62" text-anchor="middle" dominant-baseline="central">' + echapper(j.icone || '🎲') + '</text>');
  }
  // Les jeux de l'atelier devenus officiels, À bas la Flemme !, Bébé Monstre, Criaturas, Un Seul Corps et L’Île qui écoute ont une vraie image (public/affiches/), prise dans leur décor. Le rectangle attend dessous et donne sa couleur à la page (Accueil.teintes). La télé dit « sumo-neon », le hall « cree:sumo-neon ».
  function photo(titre, fichier, couleur) { return function () { return svg(titre, '<rect width="320" height="150" fill="' + couleur + '"/><image href="/affiches/' + fichier + '.webp?v=' + encodeURIComponent(window.LAIP_version || '') + '" width="320" height="150" preserveAspectRatio="xMidYMid slice"/>'); }; }
  var FIXES = { bete: bete, blitz: blitz, masques: masques, flemme: photo('À bas la Flemme !', 'a-bas-la-flemme', '#e8a02e'), bebe: photo('Bébé Monstre', 'bebe-monstre', '#6a4a9c'), criaturas: photo('Criaturas', 'criaturas', '#8b4dff'), geant: photo('Un Seul Corps', 'un-seul-corps', '#4a3a9e'), dinos: photo('L’Île qui écoute', 'ile-qui-ecoute', '#12343a'), 'sumo-neon': photo('Sumo Néon', 'sumo-neon', '#e83ab8'), d6257dd9ee: photo('Sprint Hurlant', 'sprint-hurlant', '#ff7a2e'), fc9cc01a07: photo('Tortues Turbo', 'tortues-turbo', '#1f9fe8') };
  return { de: function (j, genes) {
    try { var fixe = FIXES[String(j.id).replace(/^cree:/, '')]; if (fixe) return fixe(genes); var M = typeof Modules !== "undefined" && Modules[j.id]; if (M && M.affiche) return M.affiche(); if (M) return composee({ nom: j.nom, icone: M.icone, ambiance: 'nuit' }); } catch (e) { /* une affiche ratée n'empêche pas de jouer */ }
    return composee(j);
  } };
})();
