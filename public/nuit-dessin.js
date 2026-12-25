// La Nuit des Minuscules : tout ce qui vit sur la maquette du salon, dessiné par le code. Aucun emoji pour ce qui se joue.
// Chaque dessin reçoit g (le pinceau), X, Y (les pieds, en pixels), r (sa taille) et t (l'heure, en millisecondes).
var NuitDessin = (function () {
  var OS = '#f6efdc', NUIT = '#10132e', BEURRE = '#ffc94a', LUNE = '#dfe8ff', CLANS = ['#ff7a52', '#5fd9a6'], SOMBRES = ['#7a2a2f', '#1f6a5a'], lueurs = {};
  function rond(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832); }
  function ovale(g, x, y, a, b, c, rot) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot || 0, 0, 6.2832); g.fill(); }
  // Une lueur douce, peinte une seule fois par couleur, puis seulement agrandie.
  function lueur(g, x, y, r, c, a) {
    var s = lueurs[c]; if (!s) { s = lueurs[c] = document.createElement('canvas'); s.width = s.height = 128; var q = s.getContext('2d'), d = q.createRadialGradient(64, 64, 2, 64, 64, 64); d.addColorStop(0, c); d.addColorStop(0.35, c + '70'); d.addColorStop(1, c + '00'); q.fillStyle = d; q.fillRect(0, 0, 128, 128); }
    var avant = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; g.globalAlpha = a === undefined ? 1 : Math.max(0, a); g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; g.globalCompositeOperation = avant;
  }
  function ombre(g, X, Y, r) { ovale(g, X, Y, r, r * 0.42, 'rgba(4,6,20,.5)'); }
  function etoile5(g, x, y, r, tour) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = tour + i * 0.62832 - 1.5708, d = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); }

  // Une étoile flotte : son ombre et un fil de lumière disent où elle tombera.
  function etoile(g, X, sol, Y, r, t, or, coups) {
    var c = or ? BEURRE : LUNE, saute = coups ? Math.sin(t / 25) * r * 0.12 : 0; g.strokeStyle = or ? 'rgba(255,201,74,.35)' : 'rgba(223,232,255,.28)'; g.lineWidth = Math.max(1, r * 0.09); g.setLineDash([r * 0.18, r * 0.3]); g.beginPath(); g.moveTo(X, Y + r); g.lineTo(X, sol); g.stroke(); g.setLineDash([]); ovale(g, X, sol, r * 0.55, r * 0.24, or ? 'rgba(255,201,74,.4)' : 'rgba(223,232,255,.32)');
    lueur(g, X, Y, r * 2.6, c, 0.75 + 0.2 * Math.sin(t / 300 + X)); g.lineJoin = 'round'; etoile5(g, X + saute, Y, r * (or ? 1.2 : 1), Math.sin(t / 700 + X) * 0.25); g.fillStyle = c; g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = NUIT; rond(g, X + saute - r * 0.2, Y - r * 0.02, r * 0.09); g.fill(); rond(g, X + saute + r * 0.2, Y - r * 0.02, r * 0.09); g.fill(); g.lineWidth = r * 0.08; g.strokeStyle = NUIT; g.beginPath(); if (coups) g.arc(X + saute, Y + r * 0.26, r * 0.1, 0, 6.3); else g.arc(X, Y + r * 0.1, r * 0.17, 0.35, 2.8); g.stroke();
    if (coups) { g.strokeStyle = OS; g.lineWidth = r * 0.2; g.beginPath(); g.arc(X, Y, r * 1.55, -1.571, -1.571 + coups / 100 * 6.2832); g.stroke(); }
  }
  function goutte(g, X, Y, r, t, vaut, haut, passe) {
    if (passe && Math.sin(t / 70) > 0.2) g.globalAlpha = 0.45; var c = vaut > 1 ? BEURRE : LUNE, y = Y - haut - r * (0.75 + 0.12 * Math.sin(t / 260 + X)); if (!haut) { lueur(g, X, Y - r * 0.4, r * 2.8, c, 0.7); ovale(g, X, Y, r * 0.8, r * 0.34, 'rgba(255,255,255,.18)'); } else { var d = g.createLinearGradient(0, y - r * 5, 0, y); d.addColorStop(0, c + '00'); d.addColorStop(1, c); lueur(g, X, y, r * 2, c, 0.8); g.fillStyle = d; g.beginPath(); g.moveTo(X, y - r * 5); g.lineTo(X + r * 0.6, y); g.lineTo(X - r * 0.6, y); g.fill(); } var k = vaut > 1 ? 1.25 : 1; ovale(g, X, y, r * 0.62 * k, r * 0.7 * k, c); ovale(g, X - r * 0.18, y - r * 0.24, r * 0.2, r * 0.26, '#fff', 0.4); g.globalAlpha = 1;
  }

  // Les Braises montent des scarabées, les Rosées des grenouilles. Leur lumière voyage sur le dos.
  function minuscule(g, X, Y, r, t, clan, o) {
    var sens = o.sens < 0 ? -1 : 1, v = o.marche ? 1 : 0, bond = clan ? Math.abs(Math.sin(t / 130)) * r * 0.55 * v : Math.abs(Math.sin(t / 70)) * r * 0.1 * v; ombre(g, X, Y, r * 1.15); if (o.charge) lueur(g, X, Y - r * 1.2, r * (2 + o.charge), LUNE, 0.55);
    g.save(); g.translate(X, Y - bond); g.scale(sens, 1); if (o.dos) { g.translate(0, -r * 0.9); g.rotate(3.1416 + 0.16 * Math.sin(t / 90)); g.translate(0, r * 0.35); } if (o.ombre) g.globalAlpha = 0.6; if (o.secoue) g.translate(Math.sin(t / 22) * r * 0.14, 0); g.lineCap = 'round'; g.lineJoin = 'round'; var i, a;
    if (!clan) {
      g.strokeStyle = '#3b1420'; g.lineWidth = r * 0.15; for (i = -1; i <= 1; i++) { a = Math.sin(t / 60 + i * 2) * 0.22 * v + (o.dos ? Math.sin(t / 50 + i) * 0.3 : 0); g.beginPath(); g.moveTo(i * r * 0.5, -r * 0.3); g.lineTo(i * r * 0.62 + a * r, 0); g.stroke(); }
      ovale(g, r * 0.82, -r * 0.5, r * 0.36, r * 0.32, '#4d1a28'); g.strokeStyle = '#4d1a28'; g.lineWidth = r * 0.17; g.beginPath(); g.moveTo(r * 1.05, -r * 0.62); g.quadraticCurveTo(r * 1.45, -r * 0.8, r * 1.38, -r * 1.2); g.stroke(); ovale(g, 0, -r * 0.55, r * 0.92, r * 0.56, '#b83a34'); g.save(); g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.92, r * 0.56, 0, 0, 7); g.clip(); ovale(g, -r * 0.1, -r * 0.95, r * 0.8, r * 0.42, CLANS[0]); g.restore();
      g.strokeStyle = '#7a2a2f'; g.lineWidth = r * 0.07; g.beginPath(); g.moveTo(r * 0.55, -r * 0.92); g.quadraticCurveTo(-r * 0.1, -r * 0.62, -r * 0.88, -r * 0.6); g.stroke(); ovale(g, r * 0.94, -r * 0.58, r * 0.1, r * 0.12, OS);
    } else {
      ovale(g, -r * 0.55, -r * 0.22, r * 0.42, r * 0.24, '#2f9a72', -0.3); ovale(g, r * 0.5, -r * 0.14, r * 0.28, r * 0.14, '#2f9a72'); ovale(g, 0, -r * 0.55, r * 0.85, r * 0.55, CLANS[1]); ovale(g, r * 0.15, -r * 0.35, r * 0.6, r * 0.32, '#c9f5d8'); ovale(g, r * 0.62, -r * 0.82, r * 0.46, r * 0.36, CLANS[1]);
      ovale(g, r * 0.66, -r * 1.16, r * 0.2, r * 0.2, '#3fbf8d'); ovale(g, r * 0.7, -r * 1.17, r * 0.13, r * 0.14, OS); ovale(g, r * 0.74, -r * 1.17, r * 0.06, r * 0.08, NUIT); g.strokeStyle = '#1f6a5a'; g.lineWidth = r * 0.06; g.beginPath(); g.arc(r * 0.7, -r * 0.84, r * 0.26, 0.2, 1.9); g.stroke();
    }
    // Le cavalier : une capuche pointue, deux yeux, une lanterne au bout d'une tige.
    var hx = -r * 0.1, hy = -r * 1.3; ovale(g, hx, hy, r * 0.3, r * 0.34, SOMBRES[clan]); g.fillStyle = o.couleur || SOMBRES[clan]; g.beginPath(); g.moveTo(hx - r * 0.38, hy - r * 0.22); g.quadraticCurveTo(hx - r * 0.1, hy - r * 0.75, hx - r * 0.5, hy - r * 1.08); g.quadraticCurveTo(hx + r * 0.32, hy - r * 0.9, hx + r * 0.36, hy - r * 0.18); g.closePath(); g.fill(); ovale(g, hx + r * 0.04, hy - r * 0.12, r * 0.27, r * 0.23, '#ffe3c4'); ovale(g, hx + r * 0.1, hy - r * 0.13, r * 0.045, r * 0.07, NUIT); ovale(g, hx + r * 0.23, hy - r * 0.13, r * 0.04, r * 0.07, NUIT);
    for (i = 0; i < o.charge; i++) { ovale(g, -r * (0.52 + 0.16 * (i % 2)), -r * (1.05 + i * 0.36), r * 0.24, r * 0.24, LUNE); ovale(g, -r * (0.58 + 0.16 * (i % 2)), -r * (1.12 + i * 0.36), r * 0.08, r * 0.08, '#fff'); }
    if (o.plume) { g.strokeStyle = OS; g.lineWidth = r * 0.08; g.beginPath(); g.moveTo(hx + r * 0.25, hy + r * 0.25); g.lineTo(hx + r * 0.75, hy - r * 0.55); g.stroke(); ovale(g, hx + r * 0.82, hy - r * 0.68, r * 0.13, r * 0.32, '#fff', 0.5); } g.restore(); g.globalAlpha = 1;
    if (o.dos) for (i = 0; i < 3; i++) { a = t / 260 + i * 2.1; g.fillStyle = BEURRE; etoile5(g, X + Math.cos(a) * r, Y - r * 1.9 + Math.sin(a) * r * 0.3, r * 0.2, a); g.fill(); }
    if (o.moi) { g.strokeStyle = OS; g.lineWidth = r * 0.13; g.beginPath(); g.ellipse(X, Y, r * (1.45 + 0.1 * Math.sin(t / 180)), r * 0.68, 0, 0, 7); g.stroke(); }
  }

  // Le village s'allume et grandit avec la lumière livrée. plein : de 0 à 1.
  function village(g, X, Y, r, t, clan, plein) {
    var c = CLANS[clan], i, L = [[-0.75, 0.05, 0.62], [0.78, 0.1, 0.58], [0.02, -0.32, 0.95], [-0.32, 0.36, 0.5], [0.42, 0.42, 0.46]], n = Math.ceil(plein * 5); g.strokeStyle = c; g.globalAlpha = 0.55; g.lineWidth = r * 0.05; g.setLineDash([r * 0.16, r * 0.12]); g.beginPath(); g.ellipse(X, Y, r * 1.5, r * 1.12, 0, 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; ovale(g, X, Y, r * 1.25, r * 0.8, clan ? 'rgba(48,120,92,.75)' : 'rgba(122,52,44,.75)'); lueur(g, X, Y - r * 0.4, r * (1.6 + plein * 1.6), c, 0.25 + plein * 0.55);
    L.map(function (l, k) { return [l, k]; }).sort(function (a, b) { return a[0][1] - b[0][1]; }).forEach(function (q) {
      var l = q[0], k = q[1], x = X + l[0] * r, y = Y + l[1] * r, s = r * l[2] * (0.78 + 0.22 * plein), lit = k < n, feu = lit ? (Math.sin(t / 230 + k * 2) > -0.8 ? '#ffe28a' : '#ffc94a') : '#2a2440'; ombre(g, x, y, s * 0.5);
      if (!clan) { // une théière de terre cuite, sa cheminée fume
        ovale(g, x, y - s * 0.38, s * 0.46, s * 0.4, '#c4623f'); ovale(g, x - s * 0.1, y - s * 0.48, s * 0.3, s * 0.24, '#dd7d52'); g.strokeStyle = '#a84d33'; g.lineWidth = s * 0.1; g.beginPath(); g.arc(x - s * 0.5, y - s * 0.38, s * 0.17, 1.2, 5.1); g.stroke(); g.beginPath(); g.moveTo(x + s * 0.38, y - s * 0.34); g.lineTo(x + s * 0.64, y - s * 0.66); g.stroke(); ovale(g, x, y - s * 0.76, s * 0.26, s * 0.09, '#8a3b2b'); ovale(g, x, y - s * 0.88, s * 0.08, s * 0.08, '#8a3b2b');
        if (lit) for (i = 0; i < 2; i++) { var u = (t / 1600 + i * 0.5 + k * 0.23) % 1; g.globalAlpha = 0.35 * (1 - u); ovale(g, x + s * 0.68 + Math.sin(u * 6 + k) * s * 0.08, y - s * (0.75 + u * 0.8), s * (0.07 + u * 0.12), s * (0.07 + u * 0.12), OS); g.globalAlpha = 1; }
      } else { // un champignon, son chapeau est taché
        g.fillStyle = '#efe6cf'; g.beginPath(); g.moveTo(x - s * 0.2, y - s * 0.5); g.quadraticCurveTo(x - s * 0.14, y - s * 0.2, x - s * 0.27, y); g.lineTo(x + s * 0.27, y); g.quadraticCurveTo(x + s * 0.14, y - s * 0.2, x + s * 0.2, y - s * 0.5); g.fill(); g.fillStyle = ['#3fae8a', '#54c79b', '#2f8f86'][k % 3]; g.beginPath(); g.moveTo(x - s * 0.55, y - s * 0.48); g.quadraticCurveTo(x - s * 0.42, y - s * 1.12, x, y - s * 1.12); g.quadraticCurveTo(x + s * 0.42, y - s * 1.12, x + s * 0.55, y - s * 0.48); g.quadraticCurveTo(x, y - s * 0.34, x - s * 0.55, y - s * 0.48); g.fill(); ovale(g, x - s * 0.2, y - s * 0.8, s * 0.1, s * 0.08, '#d9f7e4'); ovale(g, x + s * 0.18, y - s * 0.9, s * 0.07, s * 0.06, '#d9f7e4'); ovale(g, x + s * 0.3, y - s * 0.62, s * 0.08, s * 0.06, '#d9f7e4');
      }
      g.fillStyle = feu; rond(g, x, y - s * 0.26, s * 0.12); g.fill(); g.strokeStyle = 'rgba(30,16,30,.55)'; g.lineWidth = s * 0.04; g.beginPath(); g.moveTo(x, y - s * 0.38); g.lineTo(x, y - s * 0.14); g.moveTo(x - s * 0.12, y - s * 0.26); g.lineTo(x + s * 0.12, y - s * 0.26); g.stroke(); if (lit) lueur(g, x, y - s * 0.26, s * 0.42, BEURRE, 0.7);
    });
  }
  // La grande chouette remplace un géant absent.
  function chouette(g, X, sol, Y, r, t, clan, rit) {
    var b = Math.sin(t / 110) * 0.5; ombre(g, X, sol, r * 0.8); g.save(); g.translate(X + (rit ? Math.sin(t / 25) * r * 0.1 : 0), Y); [-1, 1].forEach(function (k) { g.save(); g.scale(k, 1); g.rotate(-b * 0.6); ovale(g, r * 1.05, 0, r * 0.85, r * 0.34, SOMBRES[clan], -0.15); ovale(g, r * 1.0, r * 0.1, r * 0.6, r * 0.2, CLANS[clan], -0.15); g.restore(); });
    ovale(g, 0, r * 0.1, r * 0.72, r * 0.88, '#6b5a86'); ovale(g, 0, r * 0.35, r * 0.46, r * 0.52, '#c9bbe0'); [-1, 1].forEach(function (k) { g.fillStyle = '#6b5a86'; g.beginPath(); g.moveTo(k * r * 0.2, -r * 0.6); g.lineTo(k * r * 0.62, -r * 1.05); g.lineTo(k * r * 0.66, -r * 0.35); g.fill(); ovale(g, k * r * 0.3, -r * 0.28, r * 0.3, rit ? r * 0.06 : r * 0.3, OS); if (!rit) { ovale(g, k * r * 0.28, -r * 0.26, r * 0.17, r * 0.17, CLANS[clan]); ovale(g, k * r * 0.28, -r * 0.26, r * 0.09, r * 0.09, NUIT); } }); g.fillStyle = BEURRE; g.beginPath(); g.moveTo(-r * 0.1, -r * 0.1); g.lineTo(r * 0.1, -r * 0.1); g.lineTo(0, r * 0.16); g.fill(); g.restore();
  }
  function chat(g, X, Y, r, t, etat, sens, coups) {
    var dort = etat === 2, v = etat === 1 ? 1 : 0.5, k = sens < 0 ? -1 : 1, p = '#2b2542', q = '#463c66', i; ombre(g, X, Y, r * 1.2); g.save(); g.translate(X, Y); g.scale(k, 1); g.lineCap = 'round';
    if (dort) { ovale(g, 0, -r * 0.42, r * 1.02, r * 0.5, p); ovale(g, -r * 0.05, -r * 0.55, r * 0.8, r * 0.32, q); g.strokeStyle = p; g.lineWidth = r * 0.24; g.beginPath(); g.arc(0, -r * 0.36, r * 0.92, 0.35, 2.3); g.stroke(); } else {
      g.strokeStyle = p; g.lineWidth = r * 0.26; for (i = 0; i < 4; i++) { var a = Math.sin(t / (etat === 1 ? 70 : 190) + i * 1.8) * 0.3 * v; g.beginPath(); g.moveTo((i < 2 ? -0.55 : 0.5) * r, -r * 0.6); g.lineTo(((i < 2 ? -0.6 : 0.55) + (i % 2 ? 0.16 : 0) + a) * r, -r * 0.05); g.stroke(); }
      g.lineWidth = r * 0.17; g.beginPath(); g.moveTo(-r * 0.8, -r * 0.8); g.bezierCurveTo(-r * 1.5, -r * 0.8, -r * 1.05, -r * 1.7, -r * (1.45 + 0.12 * Math.sin(t / 240)), -r * 1.8); g.stroke(); ovale(g, 0, -r * 0.78, r * 0.95, r * 0.46, p); ovale(g, -r * 0.05, -r * 0.93, r * 0.72, r * 0.24, q);
    }
    var x = r * 0.85, y = dort ? -r * 0.5 : -r * 1.15; g.fillStyle = p; [-1, 1].forEach(function (c) { g.beginPath(); g.moveTo(x + c * r * 0.08, y - r * 0.28); g.lineTo(x + c * r * 0.38, y - r * 0.74); g.lineTo(x + c * r * 0.45, y - r * 0.08); g.fill(); }); ovale(g, x, y, r * 0.47, r * 0.41, p); [-1, 1].forEach(function (c) { if (dort) { g.strokeStyle = BEURRE; g.lineWidth = r * 0.05; g.beginPath(); g.arc(x + c * r * 0.18, y - r * 0.05, r * 0.1, 0.3, 2.8); g.stroke(); } else { ovale(g, x + c * r * 0.18, y - r * 0.06, r * 0.12, r * 0.14, etat === 1 ? '#ff6a4d' : BEURRE); ovale(g, x + c * r * 0.2, y - r * 0.06, r * 0.035, r * 0.12, NUIT); } }); ovale(g, x + r * 0.03, y + r * 0.13, r * 0.06, r * 0.045, '#ff9ab0'); g.restore();
    if (coups && !dort) { g.strokeStyle = OS; g.lineWidth = r * 0.12; g.beginPath(); g.arc(X, Y - r * 0.9, r * 1.5, -1.571, -1.571 + coups / 100 * 6.2832); g.stroke(); }
    if (dort) { g.fillStyle = OS; g.font = '800 ' + Math.round(r * 0.6) + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; for (i = 0; i < 2; i++) { var u = (t / 1500 + i / 2) % 1; g.globalAlpha = 1 - u; g.fillText('z', X + k * r * (1.2 + u * 0.5), Y - r * (1 + u)); g.globalAlpha = 1; } }
  }
  // La Lune tombée : un croissant posé au sol, trois crans par clan autour.
  function lune(g, X, Y, r, t, crans, tenu, n) {
    lueur(g, X, Y - r * 0.6, r * 3.4, LUNE, 0.75 + 0.15 * Math.sin(t / 300)); ombre(g, X, Y, r * 0.9); var y = Y - r * (0.95 + 0.08 * Math.sin(t / 400)); g.save(); g.translate(X, y); g.rotate(0.35 + 0.08 * Math.sin(t / 600)); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(0, 0, r, 0.9, 5.4); g.quadraticCurveTo(-r * 0.25, 0, Math.cos(0.9) * r, Math.sin(0.9) * r); g.fill(); ovale(g, -r * 0.62, -r * 0.2, r * 0.12, r * 0.12, '#e6d7a2'); ovale(g, -r * 0.5, r * 0.4, r * 0.09, r * 0.09, '#e6d7a2'); g.restore();
    [0, 1].forEach(function (c) { for (var i = 0; i < n; i++) { var x = X + (c ? 1 : -1) * r * (1.35 + i * 0.42); rond(g, x, Y + r * 0.1, r * 0.17); g.fillStyle = i < crans[c] ? CLANS[c] : 'rgba(16,19,46,.75)'; g.fill(); g.strokeStyle = CLANS[c]; g.lineWidth = r * (tenu[c] ? 0.09 : 0.04); g.stroke(); } });
  }
  function balise(g, X, Y, r, t, clan) { for (var i = 0; i < 3; i++) { var u = (t / 900 + i / 3) % 1; g.globalAlpha = 1 - u; g.strokeStyle = CLANS[clan]; g.lineWidth = r * 0.12; g.beginPath(); g.ellipse(X, Y, r * (0.5 + u * 2), r * (0.3 + u * 1.2), 0, 0, 7); g.stroke(); } g.globalAlpha = 1; }

  // ---------- image d'entrée ----------
  function affiche() {
    var e = '', i, P = [[36, 26, 6], [92, 14, 4], [128, 42, 5], [286, 24, 5], [306, 62, 3], [64, 52, 3], [16, 66, 3]]; function et(x, y, r, c) { var d = ''; for (var k = 0; k < 10; k++) { var a = k * 0.62832 - 1.5708, q = k % 2 ? r * 0.48 : r; d += (k ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); } return '<circle cx="' + x + '" cy="' + y + '" r="' + r * 2.1 + '" fill="' + c + '" opacity=".18"/><path d="' + d + 'Z" fill="' + c + '"/>'; }
    for (i = 0; i < P.length; i++) e += et(P[i][0], P[i][1], P[i][2], i % 3 ? '#dfe8ff' : '#ffc94a');
    function champignon(x, y, s, c) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-7-16q2 9-4 16h22q-6-7-4-16z" fill="#efe6cf"/><path d="M-18-14q3-22 18-22t18 22q-18 6-36 0z" fill="' + c + '"/><circle cx="-7" cy="-25" r="3" fill="#d9f7e4"/><circle cx="7" cy="-28" r="2.4" fill="#d9f7e4"/><circle cy="-6" r="4" fill="#ffe28a"/></g>'; }
    function theiere(x, y, s) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-14-16q-12 0-9 9M12-12l12-12" stroke="#a84d33" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cy="-13" rx="16" ry="14" fill="#c4623f"/><ellipse cx="-4" cy="-17" rx="10" ry="8" fill="#dd7d52"/><ellipse cy="-27" rx="9" ry="3" fill="#8a3b2b"/><circle cy="-31" r="3" fill="#8a3b2b"/><circle cy="-10" r="4.4" fill="#ffe28a"/></g>'; }
    return '<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="150" fill="#171a44"/><circle cx="252" cy="8" r="70" fill="#3a3f86" opacity=".5"/><rect y="100" width="320" height="50" fill="#26305e"/><path d="M0 100h320v4H0z" fill="#3a467f"/>' + e
      + '<g><path d="M150 64V20q0-9 9-9h46q9 0 9 9v66" fill="none"/><path d="M146 150q-10-44 16-62l-4-34q0-9 8-9t9 9l3 22 34 6q16 4 16 20v48z" fill="#f0c3a0"/><path d="M175 78l3-1 34 6q16 4 16 20v47h-14q6-52-39-72z" fill="#d89f7c"/><path d="M139 40l6 5M166 28v8M190 38l-6 6" stroke="#ffc94a" stroke-width="4" stroke-linecap="round"/></g>' + et(166, 20, 11, '#ffc94a')
      + theiere(40, 128, 1.15) + theiere(76, 138, 0.85) + theiere(14, 142, 0.8) + champignon(270, 130, 1.15, '#3fae8a') + champignon(300, 142, 0.85, '#54c79b') + champignon(240, 143, 0.8, '#2f8f86')
      + '<g transform="translate(112 136)"><ellipse rx="16" ry="4" cy="8" fill="#0c1030" opacity=".6"/><ellipse rx="14" ry="9" fill="#ff7a52"/><path d="M-13 1q12 3 22-7" stroke="#7a2a2f" stroke-width="1.6" fill="none"/><circle cx="13" cy="1" r="5.4" fill="#4d1a28"/><path d="M17-2q6-3 5-9" stroke="#4d1a28" stroke-width="2.6" fill="none"/><path d="M-7-8q3-8-3-14 13 1 13 13z" fill="#7a2a2f"/><circle cx="-1" cy="-9" r="4" fill="#ffe3c4"/><circle cx="-11" cy="-12" r="5" fill="#dfe8ff"/></g></svg>';
  }
  return { CLANS: CLANS, SOMBRES: SOMBRES, LUNE: LUNE, NUIT: NUIT, lueur: lueur, etoile: etoile, etoile5: etoile5, goutte: goutte, minuscule: minuscule, village: village, chouette: chouette, chat: chat, lune: lune, balise: balise, affiche: affiche };
})();
