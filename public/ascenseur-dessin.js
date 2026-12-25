// L'ascenseur, le dessin : les gens, les monstres et la vue depuis la cabine. Tout est tracé à la main sur un canevas, sans image.
// Une vue se pilote ainsi : jouer(tirage, essai, étage, début), fermer(t), mourir(), geler(oui). Elle prévient par `quand(quoi, x)`.
var AscenseurDessin = (function () {
  var A = window.AscenseurMonde, OS = '#f6efdc', NUIT = '#07110f', BEURRE = '#ffc94a', CORAIL = '#ff6a4d', MENTHE = '#7fd8b4', TOUR = 6.2832;
  var PEAUX = ['#f3c9a5', '#e2a878', '#c68657', '#8f5a3a', '#5f3b28'], CHEVEUX = ['#2b1c16', '#5a3420', '#a8652f', '#d9a441', '#1a1a22', '#b5432e'];
  // Chaque étage a son décor : nom, murs, sol, plafond, portes ou panneaux, motif.
  var DECORS = [null,
    ['Parking', '#6d7470', '#3c4240', '#4b524f', '#e0b02f', 'piliers'], ['Galerie marchande', '#c98a72', '#8a5a4c', '#e2b79f', '#ffd9a8', 'vitrines'], ['Appartements', '#a77b4f', '#6b3d2e', '#c9a77c', '#5b2f22', 'portes'],
    ['Piscine', '#58a9b5', '#2f7f92', '#8fd0d6', '#d8f3f1', 'carreaux'], ['Musée', '#7d3140', '#4a2430', '#a65a5f', '#e0b354', 'cadres'], ['École', '#d2b25a', '#8c7440', '#eadb9d', '#4a80a8', 'casiers'],
    ['Hôpital', '#9fc2b4', '#6f9488', '#d3e6dc', '#e9f4ee', 'portes'], ['Bureaux', '#7a87a8', '#495470', '#a9b3cc', '#cfe0ff', 'vitrines'], ['Hôtel', '#8b3f52', '#5a1f35', '#b96a70', '#e6b565', 'portes'], ['Bar du toit', '#4d4a86', '#2c2a55', '#6b67a8', '#ff9d6e', 'cadres']];
  function etageNom(n) { return n ? DECORS[n][0] : 'Rez-de-chaussée'; }

  var teintes = {};
  function mele(a, b, u) { // mélange de deux couleurs, gardé en mémoire par pas de 1/24
    u = Math.round(Math.max(0, Math.min(1, u)) * 24); var k = a + b + u; if (teintes[k]) return teintes[k];
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), f = u / 24, m = function (d) { var p = (x >> d) & 255, q = (y >> d) & 255; return Math.round(p + (q - p) * f); };
    return (teintes[k] = 'rgb(' + m(16) + ',' + m(8) + ',' + m(0) + ')');
  }

  // ---------- les gens et les autres ----------
  // x, y : les pieds. H : la taille à l'écran. p : la phase du pas. lum : 0 (noir) à 1 (plein éclairage). v : un nombre propre au personnage.
  // extra : { masque: le monstre imité } pour un fêtard déguisé, { mordu: true } pour un blessé qui a faim.
  // trahi : 0 pour un vrai humain ; pour un faux, l'éclat de ses yeux en ce moment (0,01 à 1), et une ombre qui n'est pas la sienne.
  function personnage(g, type, x, y, H, p, lum, v, trahi, extra) {
    var monstre = A.MONSTRES[type], s = Math.sin(p), s2 = Math.sin(p + Math.PI);
    function c(k) { return mele(NUIT, k, lum); }
    function rond(a, b, r, k) { g.fillStyle = k; g.beginPath(); g.arc(x + a * H, y - b * H, Math.max(0.1, r * H), 0, TOUR); g.fill(); }
    function ovale(a, b, rx, ry, k, rot) { g.fillStyle = k; g.beginPath(); g.ellipse(x + a * H, y - b * H, Math.max(0.1, rx * H), Math.max(0.1, ry * H), rot || 0, 0, TOUR); g.fill(); }
    function trait(l, e, k) { g.strokeStyle = k; g.lineWidth = e * H; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + l[0] * H, y - l[1] * H); for (var i = 2; i < l.length; i += 2) g.lineTo(x + l[i] * H, y - l[i + 1] * H); g.stroke(); }
    function forme(l, k) { g.fillStyle = k; g.beginPath(); for (var i = 0; i < l.length; i += 2) g[i ? 'lineTo' : 'moveTo'](x + l[i] * H, y - l[i + 1] * H); g.closePath(); g.fill(); }
    function boite(a, b, w, hh, r, k) { g.fillStyle = k; g.beginPath(); if (g.roundRect) g.roundRect(x + (a - w / 2) * H, y - (b + hh) * H, w * H, hh * H, r * H); else g.rect(x + (a - w / 2) * H, y - (b + hh) * H, w * H, hh * H); g.fill(); }
    function jambes(k, chaussure, ecart) { [[-1, s], [1, s2]].forEach(function (j) { var l = Math.max(0, j[1]) * 0.1, a = j[0] * (ecart || 0.065); trait([a * 0.9, 0.46, a * 1.15, 0.25 + l * 0.7, a, 0.045 + l], 0.078, c(k)); ovale(a * 1.1, 0.03 + l, 0.055, 0.032, c(chaussure)); }); }
    function bras(cote, k, peau, a, b, ca, cb) { trait([cote * 0.125, 0.745, ca === undefined ? cote * 0.2 : ca, cb === undefined ? (0.745 + b) / 2 : cb, a, b], 0.062, c(k)); rond(a, b, 0.036, c(peau)); }
    function lueur(a, b, r, k) { // ce qui brille reste visible au fond du couloir : c'est ce qui trahit un monstre de loin
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= H > 700 ? 0.12 : 0.35; rond(a, b, r * (H > 700 ? 1.6 : 2.4), k); g.restore(); rond(a, b, r, k);
    }
    if (H < 2) return;
    // l'ombre au sol
    if (trahi) { // des bras trop longs, des griffes, des cornes : l'ombre dit la vérité
      g.fillStyle = 'rgba(' + Math.round(70 + 90 * lum) + ',10,22,.72)'; g.beginPath();
      [[0, 0.03], [0.1, 0.02], [0.2, 0.07], [0.3, 0.02], [0.27, -0.03], [0.36, -0.05], [0.28, -0.07], [0.33, -0.13], [0.24, -0.09], [0.13, -0.05], [0.11, -0.13], [0.14, -0.2], [0.05, -0.16], [0, -0.17]].forEach(function (q, i, l) { g[i ? 'lineTo' : 'moveTo'](x + (q[0] + 0.012 * Math.sin(p + i)) * H, y - q[1] * H); if (i === l.length - 1) for (var n = l.length - 2; n > 0; n--) g.lineTo(x - (l[n][0] + 0.012 * Math.sin(p + n + 2)) * H, y - l[n][1] * H); }); g.closePath(); g.fill();
    } else if (type !== 'plafond') { g.fillStyle = 'rgba(0,0,0,' + 0.35 * Math.min(1, lum + 0.2) + ')'; g.beginPath(); g.ellipse(x, y, H * 0.17, H * 0.035, 0, 0, TOUR); g.fill(); }

    extra = extra || {};
    if (!monstre) {
      var peau = extra.mordu ? '#9fbf7a' : PEAUX[v % 5], poil = type === 'mamie' ? '#d9d6d0' : CHEVEUX[(v >> 3) % 6], tete = 0.885 + Math.abs(s) * 0.008, R = 0.093, haut, bas, choc = '#22262b';
      var T = { cadre: ['#2f4a78', '#263a5e'], telephone: ['#8a5fc0', '#39415a'], mamie: ['#d97b98', '#6d5a86'], joggeuse: ['#25b7a4', '#26303b'], livreur: ['#e2502f', '#33405a'], enfant: ['#f0b429', '#3f74b5'], touriste: ['#ef8a3c', '#d8c79b'], infirmier: ['#4fb6c2', '#4fb6c2'] }[type]; haut = T[0]; bas = T[1]; if (type === 'joggeuse') choc = '#ff7f6a'; if (type === 'infirmier') choc = '#f0f0ea';
      if (type === 'joggeuse') trait([0, 0.95, 0.09 * s, 0.93, 0.15 * s, 0.82], 0.05, c(poil)); // la queue de cheval
      jambes(bas, choc); if (type === 'mamie') forme([-0.12, 0.55, 0.12, 0.55, 0.17, 0.2, -0.17, 0.2], c(bas));
      boite(0, 0.44, 0.27, 0.36, 0.085, c(haut));
      if (type === 'cadre') { forme([-0.05, 0.8, 0.05, 0.8, 0, 0.62], c('#f2f0e6')); trait([0, 0.77, 0, 0.62], 0.026, c('#d43f3a')); bras(-1, haut, peau, -0.2, 0.5 + s * 0.05); bras(1, haut, peau, 0.21, 0.47 + s2 * 0.04); boite(0.23, 0.3 + s2 * 0.04, 0.19, 0.14, 0.02, c('#7a4a28')); boite(0.23, 0.36 + s2 * 0.04, 0.05, 0.03, 0.01, c('#e6b565')); }
      if (type === 'telephone') { boite(0, 0.47, 0.15, 0.09, 0.03, c('#7650a8')); bras(-1, haut, peau, -0.17, 0.5 + s * 0.03); bras(1, haut, peau, 0.075, 0.68, 0.2, 0.58); boite(0.05, 0.66, 0.06, 0.1, 0.012, '#bfe6ff'); tete -= 0.012; }
      if (type === 'mamie') { trait([0, 0.8, 0, 0.5], 0.012, c('#a84f6d')); bras(-1, haut, peau, -0.12, 0.52); boite(-0.13, 0.4, 0.13, 0.11, 0.03, c('#8f3f56')); bras(1, haut, peau, 0.2, 0.47 + s * 0.02); trait([0.2, 0.47, 0.22, 0.02], 0.022, c('#7a4a28')); }
      if (type === 'joggeuse') { trait([-0.12, 0.62, 0.12, 0.62], 0.03, c('#eafff8')); bras(-1, peau, peau, -0.1, 0.66 + s * 0.1, -0.21, 0.6); bras(1, peau, peau, 0.1, 0.66 + s2 * 0.1, 0.21, 0.6); }
      if (type === 'livreur') { bras(-1, haut, peau, -0.13, 0.56, -0.21, 0.62); bras(1, haut, peau, 0.13, 0.56, 0.21, 0.62); boite(0, 0.55 + Math.abs(s) * 0.01, 0.31, 0.055, 0.01, c('#e9d3a4')); boite(0, 0.61 + Math.abs(s) * 0.016, 0.31, 0.055, 0.01, c('#d9bd84')); }
      if (type === 'enfant') { bras(-1, haut, peau, -0.19, 0.55 + s * 0.06); bras(1, haut, peau, 0.17, 0.86, 0.2, 0.76); trait([0.17, 0.86, 0.2 + s * 0.02, 1.13], 0.008, c('#ffffff')); ovale(0.2 + s * 0.02, 1.25, 0.1, 0.125, c('#ef4f6b')); ovale(0.165 + s * 0.02, 1.3, 0.022, 0.035, c('#ffc2cd')); R = 0.115; tete = 0.88; }
      if (type === 'touriste') { [[-0.07, 0.7], [0.06, 0.62], [-0.05, 0.53], [0.08, 0.75]].forEach(function (f) { rond(f[0], f[1], 0.022, c('#ffe08a')); }); trait([-0.09, 0.79, 0, 0.62, 0.09, 0.79], 0.014, c('#33251c')); boite(0, 0.56, 0.1, 0.065, 0.015, c('#22262b')); rond(0, 0.592, 0.022, c('#9fd4ff')); bras(-1, haut, peau, -0.19, 0.5 + s * 0.04); bras(1, haut, peau, 0.2 + s * 0.035, 0.97, 0.22, 0.83); }
      if (type === 'infirmier') { boite(-0.07, 0.65, 0.028, 0.08, 0.004, c('#ffffff')); boite(-0.07, 0.675, 0.08, 0.028, 0.004, c('#ffffff')); trait([-0.06, 0.8, 0, 0.66, 0.07, 0.8], 0.014, c('#26303b')); rond(0.01, 0.64, 0.02, c('#d5dbe0')); bras(-1, haut, peau, -0.2, 0.52 + s * 0.07); bras(1, haut, peau, 0.2, 0.52 + s2 * 0.07); }
      boite(0, 0.77, 0.07, 0.06, 0.02, c(peau));
      if (type !== 'livreur' && type !== 'touriste') ovale(0, tete + 0.025, R * 1.09, R * 1.03, c(poil)); rond(0, tete - 0.004, R * 0.97, c(peau));
      if (type === 'mamie') { rond(0, tete + 0.115, 0.05, c(poil)); ovale(0, tete + 0.06, R * 0.95, 0.045, c(poil)); }
      else if (type === 'livreur') { ovale(0, tete + 0.055, R * 1.04, 0.058, c('#c43d20')); ovale(0, tete + 0.035, R * 1.15, 0.02, c('#9c2d16')); }
      else if (type === 'touriste') { ovale(0, tete + 0.05, 0.16, 0.026, c('#e9d9a6')); ovale(0, tete + 0.085, 0.085, 0.055, c('#e9d9a6')); trait([-0.08, tete + 0.062, 0.08, tete + 0.062], 0.018, c('#c2462f')); }
      else if (!extra.masque) { ovale(0, tete + 0.066, R * 0.86, 0.042, c(poil)); if (type === 'joggeuse') trait([-0.085, tete + 0.04, 0.085, tete + 0.04], 0.022, c('#ff7f6a')); }
      if (extra.mordu) { // vert, en loques, une morsure au cou et un bandage : il a l'air malade parce qu'il l'est
        forme([-0.135, 0.5, -0.09, 0.44, -0.05, 0.5, 0, 0.43, 0.05, 0.5, 0.1, 0.44, 0.135, 0.5], c('#3d1a20')); trait([-0.12, 0.72, 0.11, 0.56], 0.05, c('#efe6d2')); ovale(0.03, 0.62, 0.035, 0.026, c('#c22f2a')); ovale(0.05, 0.81, 0.032, 0.02, c('#c22f2a')); trait([0.05, 0.8, 0.06, 0.7], 0.014, c('#c22f2a'));
      }
      if (extra.masque) { masque(extra.masque, tete); return; }
      if (H > 46) { // le visage : des gens pressés, un peu inquiets
        var yx = 0.034, yy = tete + (type === 'telephone' ? -0.02 : 0.004); rond(-yx, yy, 0.0175, c(extra.mordu ? '#ffe98a' : '#ffffff')); rond(yx, yy, 0.0175, c(extra.mordu ? '#ffe98a' : '#ffffff')); rond(-yx, yy - (type === 'telephone' ? 0.008 : 0), 0.009, c('#1d1a18')); rond(yx, yy - (type === 'telephone' ? 0.008 : 0), 0.009, c('#1d1a18'));
        if (trahi > 0.05) { g.save(); g.globalAlpha *= trahi; lueur(-yx, yy, 0.02, '#ff3b30'); lueur(yx, yy, 0.02, '#ff3b30'); g.restore(); }
        trait([-yx - 0.014, yy + 0.026, -yx + 0.012, yy + 0.034], 0.007, c(poil)); trait([yx + 0.014, yy + 0.026, yx - 0.012, yy + 0.034], 0.007, c(poil)); if (extra.mordu) { ovale(0, tete - 0.05, 0.034, 0.02, c('#4a1512')); trait([0.02, tete - 0.055, 0.024, tete - 0.1], 0.011, c('#b6ff5c')); } else ovale(0, tete - 0.05, 0.015, 0.009 + 0.008 * Math.abs(s), c('#7a2f2a'));
        if (type === 'mamie') { g.strokeStyle = c('#5a4636'); g.lineWidth = 0.007 * H; [-1, 1].forEach(function (k) { g.beginPath(); g.arc(x + k * yx * H, y - yy * H, 0.027 * H, 0, TOUR); g.stroke(); }); }
      }
      return;
    }

    // Un masque en carton : un vrai humain dessous. Ses yeux ne brillent pas, l'élastique se voit et le carton est plat.
    function masque(m, b) {
      var fond = { sourire: '#1b2224', torticolis: '#c9b8a0', gueule: '#a94b58' }[m]; trait([-0.13, b, 0.13, b], 0.012, c('#f6efdc')); boite(0, b - 0.125, 0.235, 0.27, 0.07, c('#e8d3a0')); boite(0, b - 0.112, 0.21, 0.244, 0.06, c(fond));
      ovale(-0.045, b + 0.045, 0.026, 0.026, c('#f2ead2')); ovale(0.045, b + 0.045, 0.026, 0.026, c('#f2ead2')); rond(-0.045, b + 0.045, 0.012, c('#14100e')); rond(0.045, b + 0.045, 0.012, c('#14100e'));
      forme([-0.08, b - 0.005, 0.08, b - 0.005, 0.055, b - 0.075, -0.055, b - 0.075], c('#f2ead2')); for (var i = -2; i < 3; i++) trait([i * 0.026, b - 0.008, i * 0.022, b - 0.072], 0.007, c('#14100e'));
    }
    if (type === 'mannequin') { // un mannequin de vitrine : lisse, sans visage, chaque fois dans une autre pose
      var os = c('#efe7da'), gris = c('#c3b7a6'), po = v % 5, L = [[-0.27, 0.92, 0.24, 0.5], [-0.2, 0.46, 0.3, 0.86], [-0.3, 0.78, 0.3, 0.78], [-0.1, 0.72, 0.13, 0.75], [-0.13, 0.9, 0.13, 0.9]][po];
      trait([-0.05, 0.46, -0.08, 0.25, -0.07, 0.05], 0.072, gris); trait([0.05, 0.46, 0.1 - 0.04 * (po % 2), 0.26, 0.08, 0.05], 0.072, os); ovale(-0.075, 0.025, 0.05, 0.026, gris); ovale(0.09, 0.025, 0.05, 0.026, os); rond(-0.08, 0.26, 0.022, c('#7d7264')); rond(0.09, 0.26, 0.022, c('#7d7264'));
      boite(0, 0.42, 0.21, 0.13, 0.05, gris); boite(0, 0.54, 0.25, 0.26, 0.08, os); trait([-0.1, 0.545, 0.1, 0.545], 0.012, c('#7d7264')); forme([0.02, 0.8, 0.125, 0.8, 0.125, 0.56, 0.05, 0.56], gris);
      trait([-0.12, 0.75, L[0] * 0.8, (0.75 + L[1]) / 2 - 0.04, L[0], L[1]], 0.05, gris); trait([0.12, 0.75, L[2] * 0.85, (0.75 + L[3]) / 2 - 0.04, L[2], L[3]], 0.05, os); [[L[0], L[1]], [L[2], L[3]]].forEach(function (m) { rond(m[0], m[1], 0.034, os); for (var i = -1; i < 2; i++) trait([m[0], m[1], m[0] + i * 0.022, m[1] + 0.075], 0.013, os); });
      g.save(); g.translate(x, y - 0.8 * H); g.rotate([0.22, -0.3, 0, 0.42, -0.12][po]); g.translate(-x, -(y - 0.8 * H)); boite(0, 0.78, 0.055, 0.06, 0.02, gris); ovale(0, 0.905, 0.078, 0.102, os); ovale(0.03, 0.9, 0.045, 0.085, gris); ovale(-0.01, 0.905, 0.06, 0.09, os);
      ovale(-0.03, 0.915, 0.017, 0.012, c('#a89b89')); ovale(0.026, 0.915, 0.017, 0.012, c('#a89b89')); trait([-0.022, 0.862, 0.018, 0.862], 0.007, c('#a89b89')); trait([-0.03, 0.98, -0.005, 0.94, -0.02, 0.9], 0.006, c('#54493d')); g.restore();
    }
    if (type === 'sourire') { // une ombre trop grande, deux yeux, un sourire
      var o = mele('#020303', '#101a1c', lum); jambes('#0b1112', '#0b1112', 0.05); trait([0, 0.78, 0, 0.42], 0.17, o);
      [-1, 1].forEach(function (k) { var a = Math.sin(p * 0.7 + k) * 0.03; trait([k * 0.06, 0.75, k * (0.19 + a), 0.5, k * (0.15 + a), 0.2], 0.042, o); for (var i = -1; i < 2; i++) trait([k * (0.15 + a), 0.2, k * (0.15 + a) + i * 0.03, 0.1], 0.014, o); });
      ovale(Math.sin(p * 0.35) * 0.015, 0.89, 0.1, 0.115, o); var q = Math.sin(p * 0.35) * 0.015; lueur(q - 0.042, 0.92, 0.0165, '#ffffff'); lueur(q + 0.042, 0.92, 0.0165, '#ffffff');
      g.fillStyle = '#f4f1e2'; g.beginPath(); g.arc(x + q * H, y - 0.885 * H, 0.078 * H, 0.12, Math.PI - 0.12); g.quadraticCurveTo(x + q * H, y - 0.85 * H, x + (q + 0.077) * H, y - 0.876 * H); g.fill();
      if (H > 60) for (var n = -3; n < 4; n++) trait([q + n * 0.019, 0.872, q + n * 0.017, 0.812 + Math.abs(n) * 0.008], 0.004, o);
    }
    if (type === 'courant') { // un fantôme : pas de jambes, on voit le mur à travers
      g.save(); g.globalAlpha *= 0.62; var f = Math.sin(p * 0.4) * 0.03, col = mele('#1d5d66', '#bdf6ff', 0.35 + lum * 0.65); g.fillStyle = col; g.beginPath(); g.moveTo(x - 0.17 * H, y - (0.16 + f) * H); g.bezierCurveTo(x - 0.17 * H, y - 0.6 * H, x - 0.15 * H, y - (0.98 + f) * H, x, y - (0.98 + f) * H); g.bezierCurveTo(x + 0.15 * H, y - (0.98 + f) * H, x + 0.17 * H, y - 0.6 * H, x + 0.17 * H, y - (0.16 + f) * H);
      for (var i = 5; i >= 0; i--) g.lineTo(x + (-0.17 + 0.34 * i / 6) * H, y - (0.12 + (i % 2 ? 0.1 : 0) + f + Math.sin(p * 0.6 + i) * 0.03) * H); g.closePath(); g.fill();
      [-1, 1].forEach(function (k) { trait([k * 0.12, 0.68 + f, k * 0.25, 0.72 + f + Math.sin(p * 0.5 + k) * 0.05, k * 0.33, 0.62 + f], 0.055, col); }); g.restore();
      ovale(-0.05, 0.83 + f, 0.026, 0.045, '#062a30'); ovale(0.05, 0.83 + f, 0.026, 0.045, '#062a30'); ovale(0, 0.7 + f, 0.036, 0.06 + 0.02 * Math.abs(s), '#062a30'); lueur(-0.05, 0.83 + f, 0.008, '#dffbff'); lueur(0.05, 0.83 + f, 0.008, '#dffbff');
    }
    if (type === 'cou') { // un employé ordinaire, jusqu'aux épaules
      var b = Math.sin(p * 0.45), hx = b * 0.17, hy = 0.94 + Math.cos(p * 0.9) * 0.02; g.save(); jambes('#3b3f4a', '#17191d'); boite(0, 0.36, 0.25, 0.26, 0.06, c('#5a606e')); forme([-0.045, 0.62, 0.045, 0.62, 0, 0.48], c('#eceadf')); trait([0, 0.6, 0, 0.46], 0.022, c('#4c9c5b'));
      trait([-0.115, 0.58, -0.18, 0.45, -0.17, 0.32 + s * 0.04], 0.056, c('#5a606e')); trait([0.115, 0.58, 0.18, 0.45, 0.17, 0.32 + s2 * 0.04], 0.056, c('#5a606e'));
      g.strokeStyle = c('#d9b39a'); g.lineWidth = 0.052 * H; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 0.6 * H); g.bezierCurveTo(x - b * 0.22 * H, y - 0.7 * H, x + b * 0.26 * H, y - 0.78 * H, x + hx * H, y - (hy - 0.05) * H); g.stroke();
      if (H > 50) for (var a = 1; a < 7; a++) ovale(bez(a / 7, 0, -b * 0.22, b * 0.26, hx), bez(a / 7, 0.6, 0.7, 0.78, hy - 0.05), 0.028, 0.006, c('#b58b73'));
      g.translate(x + hx * H, y - hy * H); g.rotate(b * 0.9); g.translate(-x, -y);
      ovale(0, 0.005, 0.077, 0.088, c('#e8c4aa')); ovale(0, 0.062, 0.075, 0.035, c('#2b1c16')); lueur(-0.03, 0.012, 0.017, '#ffe34d'); lueur(0.03, 0.012, 0.017, '#ffe34d'); rond(-0.03, 0.012, 0.006, '#1a1200'); rond(0.03, 0.012, 0.006, '#1a1200'); ovale(0, -0.045, 0.046, 0.02, '#5a0f16'); trait([-0.04, -0.038, 0.04, -0.038], 0.008, '#fff7e0'); g.restore();
    }
    if (type === 'plafond') { // elle marche au plafond : y est le plafond, tout est à l'envers
      var robe = c('#d8d3c4'), chair = c('#a9b39a'), noir = c('#12100f'); [[-1, 0.16, s], [1, 0.16, s2], [-1, 0.08, s2], [1, 0.08, s]].forEach(function (m) { trait([m[0] * 0.05, -m[1] - 0.05, m[0] * (0.22 + m[2] * 0.03), -m[1] - 0.02 + m[2] * 0.03, m[0] * (0.27 + m[2] * 0.05), -0.01], 0.042, chair); });
      ovale(0, -0.17, 0.13, 0.13, robe); boite(0, -0.42, 0.2, 0.26, 0.07, robe); var bal = Math.sin(p * 0.5) * 0.04;
      [-0.07, -0.035, 0, 0.035, 0.07].forEach(function (k, i) { trait([k, -0.5, k + bal * 0.6, -0.72, k * 1.3 + bal, -0.86 - (i % 2) * 0.05], 0.042, noir); }); ovale(0, -0.5, 0.093, 0.1, noir); ovale(0, -0.49, 0.066, 0.078, c('#c5cdb4'));
      lueur(-0.028, -0.505, 0.016, '#ff4b3a'); lueur(0.028, -0.505, 0.016, '#ff4b3a'); ovale(0, -0.445, 0.032, 0.016 + 0.01 * Math.abs(s), '#2a0808');
    }
    if (type === 'nounou') { // une araignée en tablier
      var pat = c('#3a2036'); for (var k = 0; k < 8; k++) { var co = k % 2 ? 1 : -1, e = 0.2 + (k >> 1) * 0.065, le = Math.max(0, Math.sin(p * 1.3 + k * 1.7)) * 0.07; trait([co * 0.08, 0.36, co * (e + 0.04), 0.52 + (k >> 1) * 0.04 + le, co * (e + 0.14), le], 0.036, pat); }
      ovale(0, 0.4, 0.17, 0.15, c('#5b2f52')); forme([-0.1, 0.46, 0.1, 0.46, 0.13, 0.28, -0.13, 0.28], c('#f1ece0')); ovale(0, 0.55, 0.125, 0.115, c('#6d3a60')); ovale(0, 0.655, 0.09, 0.032, c('#f1ece0')); boite(0, 0.655, 0.1, 0.05, 0.02, c('#f1ece0'));
      [[-0.07, 0.59, 0.013], [0.07, 0.59, 0.013], [-0.032, 0.6, 0.019], [0.032, 0.6, 0.019], [-0.05, 0.555, 0.012], [0.05, 0.555, 0.012], [-0.018, 0.56, 0.01], [0.018, 0.56, 0.01]].forEach(function (z) { lueur(z[0], z[1], z[2], '#b6ff5c'); });
      forme([-0.045, 0.515, -0.012, 0.515, -0.035, 0.455 + 0.01 * s], '#fff7e0'); forme([0.045, 0.515, 0.012, 0.515, 0.035, 0.455 + 0.01 * s], '#fff7e0');
    }
    if (type === 'gueule') { // un ventre qui est une bouche
      var ch = c('#8c3b4a'), ou = 0.11 + 0.055 * Math.abs(Math.sin(p * 0.6)); jambes('#6e2c3a', '#4c1b27', 0.09); [-1, 1].forEach(function (k) { trait([k * 0.19, 0.76, k * 0.31, 0.64 + s * k * 0.05, k * 0.27, 0.45 + s * k * 0.05], 0.075, ch); });
      ovale(0, 0.63, 0.235, 0.265, ch); rond(-0.13, 0.86, 0.035, c('#a5505e')); rond(0.1, 0.875, 0.028, c('#a5505e')); ovale(0, 0.62, 0.17, ou + 0.05, '#2a0508'); ovale(0, 0.62 - ou * 0.5, 0.075, 0.045, '#ff5a78');
      for (var d = -3; d < 4; d++) { var w = Math.sqrt(1 - d * d / 13), hb = (ou + 0.05) * w; forme([d * 0.045 - 0.022, 0.62 + hb, d * 0.045 + 0.022, 0.62 + hb, d * 0.045, 0.62 + hb - 0.07], '#fff3d6'); forme([d * 0.045 - 0.022, 0.62 - hb, d * 0.045 + 0.022, 0.62 - hb, d * 0.045, 0.62 - hb + 0.06], '#fff3d6'); }
    }
    if (type === 'parasite') { // une télé sur un corps, avec deux échos décalés
      var gl = (Math.floor(p * 2.3) % 3 - 1) * 0.02; g.save(); g.globalAlpha *= 0.35; boite(gl * 3 - 0.02, 0.4, 0.3, 0.38, 0.04, '#ff2f5e'); boite(-gl * 3 + 0.02, 0.4, 0.3, 0.38, 0.04, '#2ff0ff'); g.restore();
      jambes('#4a4f45', '#22251f'); boite(gl, 0.42, 0.26, 0.36, 0.05, c('#7a7f6c')); trait([-0.13, 0.74, -0.22, 0.6, -0.2, 0.42], 0.055, c('#7a7f6c')); trait([0.13, 0.74, 0.22, 0.6, 0.2, 0.42], 0.055, c('#7a7f6c'));
      trait([-0.02, 0.99, -0.1, 1.09], 0.01, c('#c9c9c0')); trait([0.02, 0.99, 0.1, 1.09], 0.01, c('#c9c9c0')); boite(gl, 0.77, 0.31, 0.23, 0.03, c('#4a3426')); boite(gl - 0.025, 0.795, 0.22, 0.18, 0.03, '#dff7ff');
      for (var z = 0; z < 26; z++) { var za = Math.sin(z * 12.9 + Math.floor(p * 3) * 7.1), zb = Math.sin(z * 78.2 + Math.floor(p * 3) * 3.3); boite(gl - 0.025 + za * 0.095, 0.885 + zb * 0.075, 0.035, 0.012, 0, z % 2 ? '#3d5560' : '#8fb4c0'); }
      forme([gl - 0.1, 0.94, gl - 0.045, 0.915, gl - 0.09, 0.895], '#10181b'); forme([gl + 0.05, 0.94, gl - 0.005, 0.915, gl + 0.04, 0.895], '#10181b'); trait([gl - 0.09, 0.84, gl - 0.055, 0.86, gl - 0.025, 0.835, gl + 0.01, 0.86, gl + 0.04, 0.84], 0.014, '#10181b');
    }
    if (type === 'torticolis') { // marche normalement, sa tête non
      jambes('#4d3b55', '#1d1820'); boite(0, 0.44, 0.26, 0.36, 0.08, c('#b9a4c9')); trait([0, 0.8, 0, 0.45], 0.012, c('#8d77a0')); trait([-0.125, 0.745, -0.19, 0.6, -0.2, 0.5 + s * 0.05], 0.06, c('#b9a4c9')); trait([0.125, 0.745, 0.19, 0.6, 0.2, 0.5 + s2 * 0.05], 0.06, c('#b9a4c9')); boite(0, 0.77, 0.06, 0.06, 0.02, c('#cbb7a5'));
      g.save(); g.translate(x, y - 0.885 * H); g.rotate(p * 0.55); g.translate(-x, -y); [-0.085, 0.085].forEach(function (k) { trait([k, 0.02, k * 1.25, -0.13], 0.05, c('#6b1f1f')); }); ovale(0, 0.02, 0.11, 0.105, c('#6b1f1f')); rond(0, -0.005, 0.088, c('#dccbb8')); lueur(-0.034, 0.008, 0.018, '#ff4040'); lueur(0.034, 0.008, 0.018, '#ff4040'); rond(-0.034, 0.008, 0.007, '#200'); rond(0.034, 0.008, 0.007, '#200'); trait([-0.045, -0.04, -0.02, -0.055, 0.02, -0.055, 0.045, -0.04], 0.012, '#5a0f16'); g.restore();
    }
  }
  function bez(u, a, b, c, d) { var w = 1 - u; return w * w * w * a + 3 * w * w * u * b + 3 * w * u * u * c + u * u * u * d; }
  var TAILLES = { mamie: 1.5, enfant: 1.15, joggeuse: 1.62, touriste: 1.72, sourire: 2.3, courant: 1.95, cou: 2.2, plafond: 1.6, nounou: 1.95, gueule: 1.8, parasite: 1.85, torticolis: 1.7 };
  function taille(type) { return TAILLES[type] || 1.7; }
  // Un personnage seul dans un petit canevas, pour les affiches et les règles.
  function vignette(type, cote, trahi, extra) {
    var c = h('canvas', { width: cote * 2, height: cote * 2, 'aria-hidden': 'true' }), g = c.getContext('2d'), H = cote * 1.62 * (type === 'sourire' || type === 'cou' ? 1.05 : 1);
    if (extra) personnage(g, type, cote, cote * 1.88, H, 0.8, 1, 9, 0, extra); else if (trahi) personnage(g, type, cote, cote * 1.72, H, 0.8, 1, 9, 1); else if (type === 'plafond') personnage(g, type, cote, cote * 0.12, H * 1.12, 0.8, 1, 7); else personnage(g, type, cote, cote * (type === 'enfant' ? 1.95 : 1.88), type === 'enfant' ? H * 0.82 : type === 'nounou' ? H * 1.25 : H, type === 'torticolis' ? 0.9 : 0.8, 1, type.length * 7 + 4); return c;
  }

  function duo(cote) { // un monstre plié derrière un humain
    var c = h('canvas', { width: cote * 2, height: cote * 2, 'aria-hidden': 'true' }), g = c.getContext('2d'); personnage(g, 'sourire', cote * 1.28, cote * 1.8, cote * 1.66, 0.8, 1, 5); personnage(g, 'touriste', cote * 0.9, cote * 1.9, cote * 1.55, 0.8, 1, 9); return c;
  }
  function entree(cote) { // une porte entrouverte, deux yeux dedans
    var c = h('canvas', { width: cote * 2, height: cote * 2, 'aria-hidden': 'true' }), g = c.getContext('2d'); g.scale(cote / 50, cote / 50); g.fillStyle = '#e6d5a6'; g.fillRect(24, 6, 54, 88); g.fillStyle = '#12090a'; g.fillRect(29, 11, 44, 83); g.fillStyle = 'rgba(163,38,43,.6)'; g.fillRect(29, 11, 22, 83);
    g.fillStyle = '#6d4a34'; g.beginPath(); g.moveTo(73, 11); g.lineTo(52, 4); g.lineTo(52, 99); g.lineTo(73, 94); g.fill(); g.fillStyle = '#ffc94a'; g.beginPath(); g.arc(56, 55, 2.6, 0, TOUR); g.fill(); g.fillStyle = '#ffe34d'; [36, 45].forEach(function (x) { g.beginPath(); g.arc(x, 38, 2.8, 0, TOUR); g.fill(); }); return c;
  }

  // ---------- la vue depuis la cabine ----------
  function Vue(o) {
    var toile = h('canvas.as-toile'), g = toile.getContext('2d'), W = 0, Hh = 0, dpr = 1, P = null, vivante = true, gel = null, cabine = null, couloirs = {}, secoue = 0, bulles = [], s0 = 1, cx = 0, hz = 0, sol = 0, doux = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var ZC = 1.75, OEIL = 1.5, LARGE = 0.95, PORTE = 2.25, LONG = 16, MUR = 1.55, PLAF = 2.65;
    function maintenant() { return gel === null ? performance.now() : gel; }
    function X(a, z) { return cx + a * s0 * ZC / (z + ZC); } function Y(b, z) { return hz + (OEIL - b) * s0 * ZC / (z + ZC); }
    function toileDe(w, hh) { var c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, hh); return c; }
    function preparer() {
      var r = toile.getBoundingClientRect(); if (!r.width || !r.height) return false; dpr = Math.min(o.tele ? 1.5 : 2, window.devicePixelRatio || 1); W = toile.width = Math.round(r.width * dpr); Hh = toile.height = Math.round(r.height * dpr);
      s0 = Math.min(W * 0.42 / LARGE, Hh * 0.295); cx = W / 2; sol = Hh * (o.tele ? 0.86 : 0.83); hz = sol - OEIL * s0; couloirs = {}; peindreCabine(); return true;
    }
    function quad(x, pts, k) { x.fillStyle = k; x.beginPath(); pts.forEach(function (p, i) { x[i ? 'lineTo' : 'moveTo'](X(p[0], p[2]), Y(p[1], p[2])); }); x.closePath(); x.fill(); }
    function peindreCabine() { // tout ce qui ne bouge pas : parois, cadre, sol, barre
      cabine = toileDe(W, Hh); var x = cabine.getContext('2d'), gx = X(-LARGE, 0), dx = X(LARGE, 0), hy = Y(PORTE, 0), b;
      b = x.createLinearGradient(0, 0, W, 0); [[0, '#28453f'], [0.18, '#4d776c'], [0.5, '#5f8b7e'], [0.82, '#4d776c'], [1, '#28453f']].forEach(function (p) { b.addColorStop(p[0], p[1]); }); x.fillStyle = b; x.fillRect(0, 0, W, Hh);
      x.fillStyle = 'rgba(7,17,15,.22)'; for (var i = 1; i < 6; i++) { x.fillRect(gx * i / 6 | 0, 0, 2 * dpr, Hh); x.fillRect(dx + (W - dx) * i / 6 | 0, 0, 2 * dpr, Hh); }
      b = x.createLinearGradient(0, 0, 0, hy); b.addColorStop(0, 'rgba(255,240,200,.42)'); b.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = b; x.fillRect(0, 0, W, hy);
      b = x.createLinearGradient(0, sol, 0, Hh); b.addColorStop(0, '#6b3a30'); b.addColorStop(1, '#2d1714'); x.fillStyle = b; x.beginPath(); x.moveTo(0, sol + (Hh - sol) * 0.25); x.lineTo(gx - 14 * dpr, sol + 5 * dpr); x.lineTo(dx + 14 * dpr, sol + 5 * dpr); x.lineTo(W, sol + (Hh - sol) * 0.25); x.lineTo(W, Hh); x.lineTo(0, Hh); x.fill();
      var e = Math.max(9 * dpr, s0 * 0.075); x.fillStyle = '#d9c48f'; x.fillRect(gx - e, hy - e, dx - gx + 2 * e, sol - hy + e + 3 * dpr); x.fillStyle = '#8d7a4e'; x.fillRect(gx - e, sol, dx - gx + 2 * e, e * 0.55); x.strokeStyle = 'rgba(7,17,15,.5)'; x.lineWidth = 1.5 * dpr; x.strokeRect(gx - e, hy - e, dx - gx + 2 * e, sol - hy + e);
      x.fillStyle = '#d9c48f'; [[0, gx - e - 8 * dpr], [dx + e + 8 * dpr, W]].forEach(function (r) { if (r[1] - r[0] > 12 * dpr) { x.fillRect(r[0], Y(0.95, 0), r[1] - r[0], 7 * dpr); } });
      x.clearRect(gx, hy, dx - gx, sol - hy);
    }
    function couloir(n) { // le décor de l'étage, peint une fois
      if (couloirs[n]) return couloirs[n]; var c = couloirs[n] = toileDe(W, Hh), x = c.getContext('2d'), i, z, k;
      if (!n) { // le rez-de-chaussée : la rue, le jour
        var ciel = x.createLinearGradient(0, Y(PORTE, 0), 0, hz + s0 * 0.4); ciel.addColorStop(0, '#6fc3f0'); ciel.addColorStop(1, '#ffeec2'); x.fillStyle = ciel; x.fillRect(0, 0, W, Hh); x.fillStyle = '#ffd34d'; x.beginPath(); x.arc(cx + s0 * 0.45, hz - s0 * 0.42, s0 * 0.17, 0, TOUR); x.fill();
        [[-0.95, 0.6, '#7f9fc0'], [-0.5, 0.35, '#94b3cf'], [-0.1, 0.72, '#7f9fc0'], [0.3, 0.3, '#94b3cf'], [0.65, 0.52, '#86a6c6']].forEach(function (m) { x.fillStyle = m[2]; x.fillRect(cx + m[0] * s0, hz + s0 * 0.2 - m[1] * s0, s0 * 0.42, s0); }); x.fillStyle = '#6fb45a'; x.fillRect(0, hz + s0 * 0.2, W, Hh); quad(x, [[-0.9, 0, 0], [0.9, 0, 0], [0.5, 0, 18], [-0.5, 0, 18]], '#e8d9b0');
        [[-1.25, 3.2], [1.3, 4.5]].forEach(function (a) { var ax = X(a[0], a[1]), ay = Y(0, a[1]), q = s0 * ZC / (a[1] + ZC); x.fillStyle = '#7a5230'; x.fillRect(ax - q * 0.08, ay - q * 1.1, q * 0.16, q * 1.1); x.fillStyle = '#3f8f4f'; x.beginPath(); x.arc(ax, ay - q * 1.5, q * 0.62, 0, TOUR); x.fill(); }); return c;
      }
      var D = DECORS[n], murs = D[1], cotes = [-1, 1]; x.fillStyle = NUIT; x.fillRect(0, 0, W, Hh); quad(x, [[-MUR, PLAF, -0.2], [MUR, PLAF, -0.2], [MUR, PLAF, LONG], [-MUR, PLAF, LONG]], D[3]); quad(x, [[-MUR, 0, -0.2], [MUR, 0, -0.2], [MUR, 0, LONG], [-MUR, 0, LONG]], D[2]); quad(x, [[-0.75, 0, -0.2], [0.75, 0, -0.2], [0.75, 0, LONG], [-0.75, 0, LONG]], mele(D[2], D[4], 0.16));
      cotes.forEach(function (s) { quad(x, [[s * MUR, 0, -0.2], [s * MUR, PLAF, -0.2], [s * MUR, PLAF, LONG], [s * MUR, 0, LONG]], s < 0 ? murs : mele(murs, NUIT, 0.12)); quad(x, [[s * MUR, 0, -0.2], [s * MUR, 0.14, -0.2], [s * MUR, 0.14, LONG], [s * MUR, 0, LONG]], mele(murs, NUIT, 0.4)); });
      function pan(s, z1, z2, b, t, k) { quad(x, [[s * MUR, b, z1], [s * MUR, t, z1], [s * MUR, t, z2], [s * MUR, b, z2]], k); }
      cotes.forEach(function (s) { for (i = 0; i < 8; i++) { z = 0.35 + i * 2 + (s > 0 ? 0.5 : 0);
        if (D[5] === 'portes') { pan(s, z, z + 0.95, 0, 2.08, mele(murs, NUIT, 0.45)); pan(s, z + 0.06, z + 0.89, 0, 2.02, D[4]); pan(s, z + 0.2, z + 0.75, 1.15, 1.8, mele(D[4], NUIT, 0.18)); pan(s, z + 0.2, z + 0.75, 0.25, 0.95, mele(D[4], NUIT, 0.18)); pan(s, z + 0.76, z + 0.83, 1, 1.08, BEURRE); }
        if (D[5] === 'vitrines') { pan(s, z, z + 1.5, 0.55, 2.15, mele(murs, NUIT, 0.5)); pan(s, z + 0.07, z + 1.43, 0.62, 2.08, D[4]); pan(s, z + 0.25, z + 0.5, 0.62, 2.08, mele(D[4], '#ffffff', 0.45)); }
        if (D[5] === 'cadres') { pan(s, z + 0.2, z + 1.3, 1.05, 1.95, D[4]); pan(s, z + 0.3, z + 1.2, 1.14, 1.86, ['#2f6f73', '#c2583f', '#31456f', '#7a9a4a'][(i + (s > 0 ? 2 : 0)) % 4]); pan(s, z + 0.5, z + 0.8, 1.14, 1.55, mele(D[4], NUIT, 0.3)); }
        if (D[5] === 'casiers') for (k = 0; k < 3; k++) { pan(s, z + k * 0.62, z + k * 0.62 + 0.56, 0.1, 1.85, k % 2 ? D[4] : mele(D[4], '#ffffff', 0.18)); pan(s, z + k * 0.62 + 0.15, z + k * 0.62 + 0.42, 1.55, 1.62, NUIT); pan(s, z + k * 0.62 + 0.15, z + k * 0.62 + 0.42, 1.42, 1.49, NUIT); }
        if (D[5] === 'carreaux') { for (k = 0; k < 6; k++) pan(s, z - 0.35, z + 1.65, k * 0.42 + 0.38, k * 0.42 + 0.41, D[4]); pan(s, z, z + 0.03, 0, PLAF, D[4]); pan(s, z + 1, z + 1.03, 0, PLAF, D[4]); }
        if (D[5] === 'piliers') { pan(s, z, z + 0.7, 0, PLAF, mele(murs, NUIT, 0.3)); for (k = 0; k < 4; k++) pan(s, z, z + 0.7, 0.3 + k * 0.26, 0.43 + k * 0.26, k % 2 ? '#20211c' : D[4]); }
      } });
      quad(x, [[-MUR, 0, LONG], [-MUR, PLAF, LONG], [MUR, PLAF, LONG], [MUR, 0, LONG]], '#0a1614'); for (i = 0; i < 6; i++) { z = 0.9 + i * 2.7; quad(x, [[-0.35, PLAF - 0.01, z], [0.35, PLAF - 0.01, z], [0.35, PLAF - 0.01, z + 0.8], [-0.35, PLAF - 0.01, z + 0.8]], '#fff3cf'); }
      // plus c'est loin, plus c'est sombre : des tranches de nuit, du fond vers la porte
      for (i = 15; i >= 1; i--) { var zz = i; x.fillStyle = 'rgba(7,17,15,.115)'; x.beginPath(); x.rect(X(-MUR, zz), Y(PLAF, zz), X(MUR, zz) - X(-MUR, zz), Y(0, zz) - Y(PLAF, zz)); x.fill(); }
      return c;
    }

    // ---------- le temps ----------
    function jouer(tirage, a, etage, debut, bord) { P = etat(tirage, a, etage, debut, bord || 0); bulles = []; return P; }
    function etat(tirage, a, etage, base, bord) { return { tirage: tirage, a: a, etage: etage, E: etage ? A.creerEtage(tirage, a, etage) : null, base: base, ferme: null, mort: null, duree: A.FERMETURE, bord: bord, vus: 0, avant: -1e9, resume: null, suivant: null }; }
    function fermer(t, debutSuivant) { // t en ms depuis l'ouverture ; rend le bilan
      if (!P || P.ferme !== null || P.mort !== null || !P.E) return null; var b = A.bilan(P.E, t); if (b.mort) { P.condamne = true; if (o.tele) return b; }
      P.ferme = t; P.resume = b; P.suivant = etat(P.tirage, P.a, P.etage - 1, debutSuivant !== undefined ? debutSuivant : P.base + t + A.FERMETURE + A.DESCENTE, Math.max(0, P.bord + b.bord)); P.duree = P.E.passe > A.PASSE ? A.FERMETURE + 480 : A.FERMETURE;
      if (bruit()) { Son.souffle(0.35, 700, 0.5); Son.jouer([[180, 0.3, 0.12]], 'square'); } return b;
    }
    function mourir() { if (!P || P.mort !== null || !P.E) return; P.mort = Math.max(P.E.fin, maintenant() - P.base); P.tueur = P.E.tueur.type; P.ferme = null; P.suivant = null; secoue = performance.now() + 700; if (bruit()) { Son.souffle(1.3, 1400, 1.3); Son.jouer([[740, 0, 0.5], [785, 0.02, 0.5], [932, 0.04, 0.6], [87, 0, 0.9], [62, 0.25, 1.1]], 'sawtooth'); } if (!o.tele || bruit()) { Effets.cri('impact', 0.7); Effets.cri('cri'); } if (!o.tele) Effets.vibrer([350, 60, 200]); if (o.quand) o.quand('mort', P); }
    function bruit() { return Son.actif; }
    function passage() { return P.E ? P.E.passe : A.PASSE; }
    function franchi(moment, t) { return P.avant < moment && t >= moment; }
    function avancer(t) { // les événements entre deux images
      var E = P.E, lim = P.ferme === null ? Infinity : P.ferme + passage(); if (!E) { if (P.avant < 0 && t >= 0) { if (bruit()) Son.jouer([[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36, 0.7]]); if (o.quand) o.quand('rdc', P); } P.avant = t; return; }
      if (P.avant < 0 && t >= 0) { if (bruit()) Son.jouer([[988, 0, 0.35], [784, 0.16, 0.5]]); if (o.quand) o.quand('ouvre', P); }
      E.gens.forEach(function (q) {
        if (q.faux && t < lim && P.avant < q.t - q.mue && t >= q.t - q.mue) { if (bruit()) { Son.souffle(0.25, 900, 0.7); Son.jouer([[311, 0, 0.16], [233, 0.07, 0.2], [110, 0.14, 0.5]], 'sawtooth'); } if (!o.tele || bruit()) Effets.cri('grognement', 0.8); if (!o.tele) Effets.vibrer([70, 40, 110]); }
        if (q.colle && t < lim && franchi(q.colle, t)) { if (bruit()) Son.jouer([[92, 0, 0.5], [98, 0.05, 0.6], [370, 0.1, 0.2]], 'sawtooth'); if (!o.tele || bruit()) Effets.cri('grognement', 0.7); if (!o.tele) Effets.vibrer([60, 40, 90]); }
        if (q.porte && t < lim && franchi(q.t - q.d, t)) { if (bruit()) { Son.souffle(0.3, 500, 0.9); Son.jouer([[120, 0, 0.12], [90, 0.06, 0.18]], 'square'); } if (!o.tele) Effets.vibrer(40); } // la porte de côté claque, pour un humain comme pour un monstre
        if (q.mordu && q.t <= lim && franchi(q.t, t) && q.t < E.fin && P.mort === null) { P.vus = Math.max(-P.bord, P.vus - A.MORSURE); bulles.push({ x: q.x, t: performance.now(), m: '-' + A.MORSURE }); if (bruit()) Son.jouer([[196, 0, 0.16], [147, 0.1, 0.3]], 'sawtooth'); if (!o.tele) Effets.vibrer([60, 40, 60]); if (o.quand) o.quand('entre', P); }
        if (q.monstre && !q.faux && !q.colle && !q.porte && !q.statue && t < lim && P.avant < q.t - 1500 && t >= q.t - 1500 && bruit()) Son.jouer([[70, 0, 0.9], [74, 0.05, 0.9]], 'sawtooth');
        if (!q.monstre && !q.mordu && q.t <= lim && P.avant < q.t && t >= q.t && q.t < E.fin && P.mort === null) { P.vus++; bulles.push({ x: q.x, t: performance.now() }); if (bruit()) Son.jouer([[523 + Math.min(12, P.vus) * 40, 0, 0.09], [784 + Math.min(12, P.vus) * 40, 0.06, 0.16]]); if (o.quand) o.quand('entre', P); }
      });
      E.coupures.forEach(function (c) { if (t < lim + 400 && franchi(c, t)) { if (bruit()) { Son.souffle(0.12, 2600, 0.8); Son.jouer([[58, 0, 0.35]], 'square'); } if (!o.tele) Effets.vibrer(35); } if (t < lim + 400 && franchi(c + A.NOIR, t) && bruit()) Son.jouer([[1480, 0, 0.05], [2200, 0.05, 0.04]], 'square'); });
      if (P.ferme !== null && !P.coup && t >= E.fin && t > P.ferme + P.duree && E.fin - lim < 1400) { P.coup = performance.now(); secoue = P.coup + 380; if (bruit()) { Son.souffle(0.5, 180, 1.4); Son.jouer([[55, 0, 0.4]], 'square'); } if (!o.tele) Effets.vibrer('choc'); }
      P.avant = t;
      if (P.mort === null && t >= E.fin && (P.ferme === null || E.fin <= lim) && !o.tele) mourir();
    }

    // ---------- l'image ----------
    function lieu(E, q, t) { // comme A.place, avec les sauts de Monsieur Parasite quand il marche à découvert
      var L = A.place(E, q, t); if (!L || q.type !== 'parasite' || q.faux || q.colle || q.porte) return L; var u = 1 - L.z / LONG; if (u <= 0 || u >= 1) return L;
      var n = 6, k = Math.floor(u * n), f = Math.max(0, Math.min(1, (u * n - k - 0.72) / 0.28)); L.z = (1 - (k + f) / n) * LONG; return L; // il attend, puis saute
    }
    // Ce qui est posé en travers du décor : la porte de côté, entrouverte. La lueur du dedans vacille, quelque chose bouge derrière.
    function porteDeCote(E, t, ici) {
      var s = E.porte, x = s * MUR, z1 = A.SEUIL - 0.62, z2 = A.SEUIL + 0.62, haut = 2.12, sort = E.gens.some(function (q) { return q.porte && t > q.t - q.d - 120 && t < q.t - q.d + 700 || q.passe && Math.abs(t - q.t + q.d * A.SEUIL / LONG - 350) < 500; }), bouge = sort ? 1 : 0.34 + (doux ? 0 : 0.05 * Math.sin(ici / 210) * Math.sin(ici / 730));
      quad(g, [[x, 0, z1 - 0.1], [x, haut + 0.1, z1 - 0.1], [x, haut + 0.1, z2 + 0.1], [x, 0, z2 + 0.1]], '#e6d5a6'); quad(g, [[x, 0, z1], [x, haut, z1], [x, haut, z2], [x, 0, z2]], '#050a0a');
      g.save(); g.globalAlpha = 0.5 + (doux ? 0 : 0.16 * Math.sin(ici / 300)); quad(g, [[x, 0, z1], [x, haut, z1], [x, haut, z1 + 1.24 * bouge], [x, 0, z1 + 1.24 * bouge]], '#a3262b'); quad(g, [[x, 0.005, z1], [x - s * 0.95, 0.005, z1 - 0.35], [x - s * 0.95, 0.005, z1 + 0.5], [x, 0.005, z1 + 1.24 * bouge]], 'rgba(163,38,43,.75)'); g.restore();
      var ex = x - s * 0.95 * bouge, ez = z2 - 0.18 * bouge; quad(g, [[x, 0, z2], [x, haut, z2], [ex, haut, ez], [ex, 0, ez]], '#6d4a34'); quad(g, [[x + (ex - x) * 0.18, 0.3, z2], [x + (ex - x) * 0.18, 1.85, z2], [x + (ex - x) * 0.82, 1.85, ez], [x + (ex - x) * 0.82, 0.3, ez]], '#543624'); 
    }
    function dessiner() {
      if (!vivante) return; requestAnimationFrame(dessiner); if (!P) return;
      if (!W || Math.abs(toile.clientWidth * dpr - W) > 2 || Math.abs(toile.clientHeight * dpr - Hh) > 2) if (!preparer()) return;
      var t = maintenant() - P.base; if (gel === null) avancer(t);
      if (P.ferme !== null && P.suivant && t > P.ferme + P.duree + 1050) { P = P.suivant; t = maintenant() - P.base; }
      image(t);
    }
    function grincer(u) { return P.duree > A.FERMETURE && u > 0 && u < 1 ? u + Math.sin(u * TOUR * 3) * 0.055 : u; } // la porte grippée avance par à-coups
    function image(t) {
      var E = P.E, ici = performance.now(), ouv = P.mort !== null ? 1 : P.ferme !== null ? 1 - Math.min(1, Math.max(0, grincer((t - P.ferme) / P.duree))) : Math.min(1, Math.max(0, t / A.OUVERTURE)), gx = X(-LARGE, 0), dx = X(LARGE, 0), hy = Y(PORTE, 0), descend = ouv === 0, i;
      if (P.ferme === null && P.mort === null) ouv = ouv * ouv * (3 - 2 * ouv); // l'ouverture est douce, la fermeture est franche
      g.save(); if (ici < secoue && !doux) g.translate((Math.random() - 0.5) * 11 * dpr, (Math.random() - 0.5) * 11 * dpr); else if (descend && !doux && E) g.translate(0, Math.sin(ici / 38) * 0.8 * dpr);
      g.save(); g.beginPath(); g.rect(gx, hy, dx - gx, sol - hy); g.clip();
      var dehors = [], dedans = [];
      if (ouv > 0) {
        g.drawImage(couloir(P.etage), 0, 0); if (E) {
          if (E.porte) porteDeCote(E, t, ici); var nuit = A.coupee(E, t); if (E.noir) { g.drawImage(penombre(), 0, 0); }
          var pres = E.fin - t, clign = doux || E.venue !== 'marche' ? 0 : Math.sin(ici / 47) * Math.sin(ici / 131) > 0.55 ? 0.22 : 0; if (pres < 3200 && clign) { g.fillStyle = 'rgba(7,17,15,' + clign + ')'; g.fillRect(gx, hy, dx - gx, sol - hy); }
          var lim = P.ferme === null ? Infinity : P.ferme + E.passe;
          if (!nuit) E.gens.forEach(function (q) {
            var L = lieu(E, q, t), entre = q.t <= lim; if (!L) return; if (t >= q.t) { if (entre && !(P.mort !== null && q.t >= E.fin)) { var w = (t - q.t) / 520; if (w < 1) dedans.push([q, w]); return; } if (P.mort !== null && q.t >= E.fin) L.z = 0.3; else return; } dehors.push([q, L.z, L.x]);
          });
          dehors.sort(function (a, b) { return b[1] - a[1]; }); dehors.forEach(function (d) {
            var q = d[0], z = d[1], e = s0 * ZC / (z + ZC), lum = E.noir ? Math.max(0.05, Math.min(1, 1.5 - z / 3.1)) : Math.max(0.14, Math.min(1, 1.12 - z / 13)), ap = q.porte || q.passe && z <= A.SEUIL ? 1 : Math.min(1, (LONG - z) / 0.8), plie = q.colle ? 0.74 + 0.26 * Math.max(0, Math.min(1, (t - q.colle) / 420)) : 1, mue = q.faux ? t - q.t + q.mue : 1e9, type = mue < 0 ? q.faux : q.type, pas = ici / (q.monstre && mue >= 0 ? 120 : q.mordu ? 150 : 95) + q.v % 7, xx = X(d[2] * 0.95 + (q.colle && !doux ? Math.sin(ici / 330) * 0.1 : 0) + (q.mordu ? Math.sin(ici / 260) * 0.05 : 0) + (type === 'courant' ? Math.sin(ici / 420) * 0.12 : 0), z), yy = Y(type === 'plafond' ? PLAF : 0, z), h0 = taille(type) * e * plie, v = q.statue ? q.v + E.coupures.filter(function (c) { return c <= t; }).length : q.v; g.globalAlpha = ap;
            if (mue < 0) { var ec = Math.max(0.01, Math.pow(Math.max(0, Math.sin((t + q.v % 900) / 900 * TOUR)), 6)); personnage(g, type, xx + (mue > -350 && !doux ? Math.sin(ici / 14) * e * 0.035 : 0), yy, h0, pas, lum, q.v, mue > -350 ? 1 : P.tirage.calme || (t + q.v % 1500) % 1500 < 520 ? ec : 0); } // l'ombre ment par moments : il faut le regarder plus d'une seconde
            else if (mue < 280) { // la mue : l'humain se déchire, le monstre pousse à travers
              var u = mue / 280; g.globalAlpha = 1 - u; g.save(); g.translate(xx, yy); g.scale(1 + u * 0.35, 1 - u * 0.25); personnage(g, q.faux, 0, 0, taille(q.faux) * e, pas, lum, q.v, 1); g.restore(); g.globalAlpha = 0.35 + 0.65 * u; personnage(g, type, xx, yy, h0 * (0.72 + 0.4 * u - 0.12 * u * u), pas, lum, q.v);
              g.globalAlpha = 0.7 * (1 - u); g.strokeStyle = '#ff4b3a'; g.lineCap = 'round'; g.lineWidth = Math.max(2, e * 0.05); for (var ra = 0; ra < 9; ra++) { var an = ra * 0.7 + q.v, r1 = e * (0.35 + u * 0.5), r2 = r1 + e * 0.28; g.beginPath(); g.moveTo(xx + Math.cos(an) * r1, yy - h0 * 0.55 + Math.sin(an) * r1); g.lineTo(xx + Math.cos(an) * r2, yy - h0 * 0.55 + Math.sin(an) * r2); g.stroke(); }
            } else personnage(g, type, xx, yy, h0, pas, lum, v, 0, q);
            g.globalAlpha = 1;
          });
          if (nuit) { g.fillStyle = 'rgba(2,5,5,.965)'; g.fillRect(gx, hy, dx - gx, sol - hy); }
        } else for (i = 0; i < Math.min(P.bord, 9); i++) { var u = Math.max(0, t / 1000 - 0.5 - i * 0.22), zz = Math.min(12, 0.3 + u * 2.4); if (u > 0) personnage(g, dosType(i), X(((i * 0.37) % 1 - 0.5) * 1.3, zz), Y(0, zz), taille(dosType(i)) * s0 * ZC / (zz + ZC), ici / 95 + i, 1, i * 13 + 5); }
      }
      if (ouv < 1) portes(ouv, gx, dx, hy); g.restore();
      if (cabine) g.drawImage(cabine, 0, 0); afficheur(gx, dx, hy, descend);
      dedans.forEach(function (d) { var q = d[0], w = d[1], z = -0.75 * w, e = s0 * ZC / (z + ZC); g.globalAlpha = Math.max(0, 1 - w * w); personnage(g, q.type, X(q.x + (q.x < 0 ? -1 : 1) * 0.55 * w, z), Y(0, z), taille(q.type) * e, ici / 95, 1, q.v, 0, q); g.globalAlpha = 1; });
      foule(P.bord + P.vus, ici); if (ouv < 0.15 && P.resume) resumer(t);
      bulles = bulles.filter(function (b) { return ici - b.t < 800; }); bulles.forEach(function (b) { var w = (ici - b.t) / 800; texte(b.m || '+1', X(b.x * 1.1, 0), Y(1.75 + w * 0.5, 0), s0 * 0.3, b.m ? CORAIL : MENTHE, 1 - w * w); });
      if (E) avertir(E, t);
      g.restore(); if (P.mort !== null) saut(t);
    }
    function dosType(i) { return ['cadre', 'joggeuse', 'touriste', 'enfant', 'infirmier', 'livreur', 'telephone', 'mamie'][(i * 5 + P.a) % 8]; }
    function portes(ouv, gx, dx, hy) {
      var l = (dx - gx) / 2, pas = l * ouv, hh = sol - hy; [[gx - pas, 1], [gx + l + pas, -1]].forEach(function (p) {
        var b = g.createLinearGradient(p[0], 0, p[0] + l, 0); b.addColorStop(0, p[1] > 0 ? '#7d9b92' : '#dbe5dc'); b.addColorStop(0.5, '#a9c0b6'); b.addColorStop(1, p[1] > 0 ? '#dbe5dc' : '#7d9b92'); g.fillStyle = b; g.fillRect(p[0], hy, l, hh); g.strokeStyle = 'rgba(16,35,31,.35)'; g.lineWidth = 2 * dpr; g.strokeRect(p[0] + l * 0.14, hy + hh * 0.06, l * 0.72, hh * 0.4); g.strokeRect(p[0] + l * 0.14, hy + hh * 0.52, l * 0.72, hh * 0.42); g.fillStyle = '#10231f'; g.fillRect(p[1] > 0 ? p[0] + l - 2.5 * dpr : p[0], hy, 2.5 * dpr, hh); });
      if (P.coup) { g.fillStyle = 'rgba(16,35,31,.3)'; g.beginPath(); g.ellipse(gx + l * 1.25, hy + hh * 0.4, l * 0.2, l * 0.26, 0.3, 0, TOUR); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2.5 * dpr; g.stroke(); }
      if (!P.E) { g.globalAlpha = 0.35; g.fillStyle = '#ffeec2'; g.fillRect(cx - 3 * dpr, hy, 6 * dpr, hh); g.globalAlpha = 1; }
    }
    function afficheur(gx, dx, hy, descend) {
      var l = Math.min((dx - gx) * 0.78, s0 * 1.5), hh = Math.min(hy * 0.52, s0 * 0.36), y = (hy - s0 * 0.075) / 2 - hh / 2; if (hh < 14 * dpr) return; g.fillStyle = '#0a1210'; g.beginPath(); if (g.roundRect) g.roundRect(cx - l / 2, y, l, hh, hh * 0.22); else g.rect(cx - l / 2, y, l, hh); g.fill();
      g.fillStyle = P.mort !== null ? '#ff4b3a' : P.etage ? '#ffab3d' : MENTHE; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '800 ' + hh * 0.74 + 'px Bricolage, system-ui, sans-serif'; var n = P.mort !== null ? '!' : P.etage ? String(P.etage) : 'RDC'; g.fillText(n, cx - l / 2 + hh * 0.35, y + hh * 0.54); var w = g.measureText(n).width; if (descend && P.etage) { g.globalAlpha = 0.5 + 0.5 * Math.sin(performance.now() / 110); }
      g.font = '700 ' + hh * 0.38 + 'px Bricolage, system-ui, sans-serif'; g.fillText((P.etage ? '▼ ' : '') + (P.mort !== null ? 'Intrus' : etageNom(P.etage)), cx - l / 2 + hh * 0.7 + w, y + hh * 0.54, l - hh - w); g.globalAlpha = 1;
    }
    function foule(n, ici) { // les gens déjà sauvés, de dos, serrés autour de toi
      var m = Math.min(n, o.tele ? 16 : 12), r = s0 * 0.155, i; for (i = m - 1; i >= 0; i--) {
        var rang = i < 6 ? 0 : 1, k = i % 6, cote = k % 2 ? 1 : -1, bord = Math.min(W * 0.5, s0 * 1.55), x = cx + cote * (bord - r * (0.5 + (k >> 1) * 1.55) - rang * r * 0.7), y = Hh - r * (0.45 + (k >> 1) * -0.28) - (1 - rang) * r * 0.2 - rang * r * 1.05 + Math.sin(ici / 600 + i * 2) * 1.5 * dpr, v = i * 13 + 5;
        g.fillStyle = mele(['#2f4a78', '#25b7a4', '#ef8a3c', '#f0b429', '#4fb6c2', '#e2502f', '#8a5fc0', '#d97b98'][(i * 5) % 8], NUIT, 0.35 + rang * 0.15); g.beginPath(); g.ellipse(x, y + r * 1.75, r * 1.55, r * 1.05, 0, 0, TOUR); g.fill(); g.fillStyle = mele(PEAUX[v % 5], NUIT, 0.4); g.fillRect(x - r * 0.3, y + r * 0.6, r * 0.6, r * 0.5); g.fillStyle = mele(CHEVEUX[(v >> 3) % 6], NUIT, 0.25 + rang * 0.2); g.beginPath(); g.ellipse(x, y, r * 0.86, r, 0, 0, TOUR); g.fill(); g.strokeStyle = 'rgba(246,239,220,.13)'; g.lineWidth = 2 * dpr; g.stroke();
      }
    }
    function texte(m, x, y, t, k, alpha) { g.save(); g.globalAlpha = Math.max(0, Math.min(1, alpha === undefined ? 1 : alpha)); g.font = '800 ' + t + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = t * 0.2; g.strokeStyle = '#10231f'; g.strokeText(m, x, y, W * 0.94); g.fillStyle = k; g.fillText(m, x, y, W * 0.94); g.restore(); }
    // L'étage prévient de ses ennuis pendant que la porte s'ouvre : on doit pouvoir changer sa façon de jouer.
    function avertir(E, t) {
      var m = E.passe > A.PASSE ? 'Porte grippée, ferme plus tôt' : E.noir ? 'Panne de courant' : E.venue === 'statue' ? 'La lumière saute' : null; if (!m || P.mort !== null || P.ferme !== null) return;
      var w = Math.max(0, Math.min(1, (t + 900) / 200, (2300 - t) / 300)); if (w > 0) texte(m, cx, Y(2.02, 0), s0 * 0.145, BEURRE, w);
    }
    var ombre = null; function penombre() { // la seule lumière vient de la cabine : on ne voit clair qu'à trois mètres
      if (ombre && ombre.width === W && ombre.height === Hh) return ombre; ombre = toileDe(W, Hh); var x = ombre.getContext('2d'); for (var i = 14; i >= 1; i--) { var z = i * 0.75; x.fillStyle = 'rgba(3,7,9,.34)'; x.fillRect(X(-MUR, z), Y(PLAF, z), X(MUR, z) - X(-MUR, z), Y(0, z) - Y(PLAF, z)); } return ombre;
    }
    function resumer(t) {
      var b = P.resume, w = Math.min(1, (t - P.ferme - 380) / 160), y = Y(1.55, 0); if (w <= 0) return; texte(b.bord ? (b.bord > 0 ? '+' : '') + b.bord : b.mordus ? '0' : 'Personne', cx, y, s0 * (b.bord ? 0.62 : 0.34) * (1.35 - 0.35 * w), b.bord > 0 ? MENTHE : b.bord ? CORAIL : OS, w);
      if (b.marge < 1500) texte(b.marge < 350 ? 'Ouf ! À ' + sec(b.marge) + ' s près' : 'Monstre à ' + sec(b.marge) + ' s', cx, y + s0 * 0.5, s0 * 0.165, b.marge < 350 ? BEURRE : OS, w); if (b.mordus) texte('Le mordu en a croqué ' + A.MORSURE, cx, y + s0 * 0.95, s0 * 0.145, '#ffb7a6', w); else if (b.leurre) texte('Ce monstre ne montait pas', cx, y + s0 * 0.95, s0 * 0.145, BEURRE, w);
      if (b.dehors) texte(b.dehors + (b.dehors > 1 ? ' restés' : ' resté') + ' dehors', cx, y + s0 * 0.74, s0 * 0.145, '#ffb7a6', w);
    }
    function sec(ms) { return (Math.max(0, ms) / 1000).toFixed(2).replace('.', ','); }
    function saut(t) { // le monstre entre : tout l'écran, une seule fois, sans clignotement
      var u = Math.min(1, (t - P.mort) / 420), M = A.MONSTRES[P.tueur], v = u * u, ici = performance.now(), base = taille(P.tueur) * s0, k = base + (Hh * (P.tueur === 'gueule' ? 2 : P.tueur === 'nounou' ? 2.2 : 2.9) - base) * v; g.fillStyle = 'rgba(60,4,8,' + 0.86 * u + ')'; g.fillRect(0, 0, W, Hh); var y = Y(1.4, 0) + (Hh * 0.36 - Y(1.4, 0)) * v; var pas = doux ? 1 : ici / 170; personnage(g, P.tueur, cx - (P.tueur === 'cou' ? Math.sin(pas * 0.45) * 0.17 * k : 0), P.tueur === 'plafond' ? y - 0.49 * k : y + M.visage * k, k, pas, 1, 3);
    }
    requestAnimationFrame(dessiner);
    return { el: toile, jouer: jouer, fermer: fermer, mourir: mourir, maintenant: maintenant, etat: function () { return P; }, vider: function () { P = null; g.clearRect(0, 0, W, Hh); }, fin: function () { vivante = false; },
      geler: function (oui) { if (oui && gel === null) gel = performance.now(); else if (!oui && gel !== null) { var d = performance.now() - gel; gel = null; for (var q = P; q; q = q.suivant) q.base += d; } } };
  }

  // L'image d'entrée du jeu : ce qu'on voit depuis la cabine, une demi-seconde trop tard.
  function affiche() {
    var i, s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true"><defs>' +
      '<linearGradient id="asc-metal" x1="0" x2="1"><stop offset="0" stop-color="#5f7d74"/><stop offset=".55" stop-color="#b9cdc3"/><stop offset="1" stop-color="#e4ece4"/></linearGradient><linearGradient id="asc-metal2" x1="1" x2="0"><stop offset="0" stop-color="#5f7d74"/><stop offset=".55" stop-color="#b9cdc3"/><stop offset="1" stop-color="#e4ece4"/></linearGradient>' +
      '<radialGradient id="asc-nuit" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#1a0508"/><stop offset=".35" stop-color="#5a1420"/><stop offset="1" stop-color="#c2423a"/></radialGradient><radialGradient id="asc-halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff6a4d" stop-opacity=".75"/><stop offset="1" stop-color="#ff6a4d" stop-opacity="0"/></radialGradient><linearGradient id="asc-sol" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2a0a10"/><stop offset="1" stop-color="#a03a33"/></linearGradient></defs>' +
      '<rect width="320" height="150" fill="#16302a"/><rect x="82" y="16" width="156" height="118" fill="url(#asc-nuit)"/><path d="M82 134L138 82h44l56 52z" fill="url(#asc-sol)"/><path d="M118 134l28-52h28l28 52z" fill="#e6b565" opacity=".28"/><path d="M82 16l56 26v40L82 134zM238 16l-56 26v40l56 52z" fill="#8b2f38"/><path d="M82 16l56 26h44l56-26z" fill="#6b1d28"/>' +
      '<path d="M92 33l13 5v68l-13 11zM114 42l9 4v43l-9 8zM128 47l6 2v30l-6 5zM228 33l-13 5v68l13 11zM206 42l-9 4v43l9 8zM192 47l-6 2v30l6 5z" fill="#3a0f18"/><path d="M146 20h28l-5 7h-18zM150 31h20l-3 4h-14z" fill="#fff0c2"/>';
    // le Grand Sourire, au fond, bien trop grand
    s += '<ellipse cx="160" cy="66" rx="52" ry="42" fill="url(#asc-halo)"/><g fill="none" stroke="#070909" stroke-linecap="round"><path d="M157 78l-2 30M164 78l2 30" stroke-width="5"/><path d="M160.500 54v26" stroke-width="13"/><path d="M156 57l-17 16 5 24M165 57l17 16-5 24" stroke-width="4"/><path d="M144 97l-4 7M144 97l0 8M144 97l4 7M177 97l-4 7M177 97l0 8M177 97l4 7" stroke-width="1.600"/></g><ellipse cx="160.500" cy="43" rx="10.500" ry="12" fill="#070909"/><circle cx="156" cy="40" r="2" fill="#fff"/><circle cx="165" cy="40" r="2" fill="#fff"/><path d="M152.500 45.500q8 2.500 16 0q-2 7.500-8 7.500t-8-7.500z" fill="#f6efdc"/><path d="M156 46.600v5M160.500 47v6M165 46.600v5" stroke="#070909" stroke-width=".6"/>';
    // une main-araignée sur le mur, des yeux dans les portes
    s += '<g fill="#b6ff5c"><circle cx="98" cy="66" r="1.500"/><circle cx="102" cy="67" r="1.500"/><circle cx="117.500" cy="62" r="1"/><circle cx="120.200" cy="62.500" r="1"/></g><g fill="#ffe34d"><circle cx="219" cy="60" r="1.500"/><circle cx="223" cy="59" r="1.500"/></g>';
    // trois fuyards
    function fuyard(x, y, k, corps, bas, peau, poil, plus) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><ellipse cx="0" cy="0" rx="13" ry="2.500" fill="#000" opacity=".35"/><path d="M-4-24l-4 12 1 11M4-24l6 10-3 8" stroke="' + bas + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="-10" y="-47" width="20" height="26" rx="7" fill="' + corps + '"/>' + plus + '<circle cx="0" cy="-55" r="8.500" fill="' + poil + '"/><circle cx="0" cy="-53.500" r="7.500" fill="' + peau + '"/><circle cx="-2.800" cy="-54" r="1.700" fill="#fff"/><circle cx="2.800" cy="-54" r="1.700" fill="#fff"/><circle cx="-2.800" cy="-54" r=".9" fill="#1d1a18"/><circle cx="2.800" cy="-54" r=".9" fill="#1d1a18"/><ellipse cx="0" cy="-49.500" rx="1.700" ry="2" fill="#7a2f2a"/></g>'; }
    function bras(k, d) { return '<path d="' + d + '" stroke="' + k + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'; }
    s += fuyard(131, 119, 0.72, '#25b7a4', '#26303b', '#e2a878', '#5a3420', bras('#e2a878', 'M-9-43l-9 5 6-9M9-43l9 7-5 7')) + fuyard(193, 126, 0.92, '#ef8a3c', '#d8c79b', '#8f5a3a', '#1a1a22', bras('#ef8a3c', 'M9-43l8-12-2-10M-9-43l-9 8 2 9')) + fuyard(160, 139, 1.16, '#2f4a78', '#263a5e', '#f3c9a5', '#a8652f', '<path d="M-4-47h8l-4 13z" fill="#f2f0e6"/><path d="M0-46v11" stroke="#d43f3a" stroke-width="2.400"/>' + bras('#2f4a78', 'M-9-43l-11-8-3-11M9-43l11 9 0 9') + '<rect x="14" y="-26" width="14" height="10" rx="1.500" fill="#7a4a28"/>');
    // les portes, qui se referment
    s += '<g><rect x="82" y="16" width="31" height="118" fill="url(#asc-metal)"/><rect x="207" y="16" width="31" height="118" fill="url(#asc-metal2)"/><path d="M87 24h20v46H87zM87 80h20v46H87zM213 24h20v46h-20zM213 80h20v46h-20z" fill="none" stroke="#10231f" stroke-opacity=".3" stroke-width="1.500"/><path d="M112 16h1.800v118H112zM206.200 16h1.800v118h-1.800z" fill="#10231f"/></g>';
    s += '<path d="M76 10h168v124h-6V16H82v118h-6z" fill="#d9c48f"/><rect x="0" y="0" width="76" height="150" fill="#2f5249"/><rect x="244" y="0" width="76" height="150" fill="#2f5249"/><rect x="0" y="0" width="320" height="10" fill="#3f6a5f"/><path d="M0 150l0-9 76-7h168l76 7v9z" fill="#5a2f28"/><path d="M24 0v141M50 0v138M270 0v138M296 0v141" stroke="#16302a" stroke-width="1.500" opacity=".6"/><rect x="0" y="82" width="70" height="4" rx="2" fill="#d9c48f"/>';
    // le bouton : fermer, vite
    s += '<rect x="258" y="36" width="44" height="72" rx="8" fill="#10231f"/><circle cx="280" cy="58" r="13" fill="#ff6a4d"/><circle cx="280" cy="58" r="13" fill="none" stroke="#ffc94a" stroke-width="2.500"/><path d="M270.500 52.500v11l7-5.500zM289.500 52.500v11l-7-5.500z" fill="#10231f"/>'; for (i = 0; i < 6; i++) s += '<circle cx="' + (268 + (i % 3) * 12) + '" cy="' + (84 + (i > 2 ? 12 : 0)) + '" r="3.800" fill="' + (i === 3 ? '#ffc94a' : '#5f7d74') + '"/>';
    return s + '</svg>';
  }
  return { Vue: Vue, personnage: personnage, vignette: vignette, duo: duo, entree: entree, etageNom: etageNom, affiche: affiche };
})();
