// Les décors et les personnages des épreuves de la nuit, tracés à la main dans un canevas. Rien n'est chargé, tout se calcule.
// Chaque scène reçoit (g, L, H, t, e) : le crayon, la largeur et la hauteur en pixels, l'heure en secondes, et ce qu'il faut montrer.
// Ce qui ne bouge pas est peint une seule fois dans une image gardée (fond), pour rester fluide sur une vieille télé.
var EpreuvesDessin = (function () {
  var E = Epreuves, PI = Math.PI, TAU = PI * 2, FONDS = {}, NB = 0;
  // Une image gardée, refaite seulement si la taille ou le sujet change. On n'en garde que quelques-unes : un téléphone a peu de mémoire.
  function fond(cle, l, h, peindre) {
    l = Math.max(1, Math.round(l)); h = Math.max(1, Math.round(h)); cle += ':' + l + 'x' + h; var f = FONDS[cle]; if (f) { f.vu = ++NB; return f.c; }
    var cles = Object.keys(FONDS); if (cles.length > 11) { cles.sort(function (a, b) { return FONDS[a].vu - FONDS[b].vu; }); FONDS[cles[0]].c.width = 0; delete FONDS[cles[0]]; }
    var c = document.createElement('canvas'); c.width = l; c.height = h; peindre(c.getContext('2d'), l, h); FONDS[cle] = { c: c, vu: ++NB }; return c;
  }
  function rond(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); }
  function ovale(g, x, y, a, b, c, rot) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot || 0, 0, TAU); g.fill(); }
  function boite(g, x, y, l, h, r, c) { r = Math.min(r, l / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } }
  function degrade(g, x0, y0, x1, y1, t) { var d = g.createLinearGradient(x0, y0, x1, y1); t.forEach(function (c, i) { d.addColorStop(Array.isArray(c) ? c[0] : i / (t.length - 1), Array.isArray(c) ? c[1] : c); }); return d; }
  function halo(g, x, y, r, t) { var d = g.createRadialGradient(x, y, 0, x, y, r); t.forEach(function (c, i) { d.addColorStop(i / (t.length - 1), c); }); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // max : la largeur à ne pas dépasser ; le texte rétrécit s'il le faut.
  function texte(g, s, x, y, taille, c, contour, max) { g.font = '800 ' + taille + 'px Bricolage, system-ui, sans-serif'; if (max) { var large = g.measureText(s).width; if (large > max) { taille *= max / large; g.font = '800 ' + taille + 'px Bricolage, system-ui, sans-serif'; } } g.textAlign = 'center'; g.textBaseline = 'middle'; if (contour) { g.lineJoin = 'round'; g.lineWidth = taille * 0.24; g.strokeStyle = contour; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); }
  function emoji(g, s, x, y, taille) { g.font = taille + 'px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(s, x, y + taille * 0.06); }
  function nuance(c, k) { // éclaircit (k > 0) ou assombrit une couleur
    if (c.charAt(0) !== '#') return c; if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    var n = parseInt(c.slice(1), 16), f = function (v) { return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); }; return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')';
  }
  // Le jeton d'un joueur : sa couleur, un bord clair, son visage.
  function jeton(g, x, y, r, j) { rond(g, x, y, r * 1.12, '#10231f'); rond(g, x, y, r, '#f6efdc'); rond(g, x, y, r * 0.88, j.couleur); emoji(g, j.emoji, x, y, r * 1.18); }
  function nom(g, s, x, y, taille) { if (s.length > 11) s = s.slice(0, 10) + '…'; g.font = '700 ' + taille + 'px Bricolage, system-ui, sans-serif'; var l = g.measureText(s).width + taille * 0.9; boite(g, x - l / 2, y - taille * 0.68, l, taille * 1.36, taille * 0.68, 'rgba(16,35,31,.82)'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f6efdc'; g.fillText(s, x, y + taille * 0.05); }
  function etoile(g, x, y, r, c, rot) { g.fillStyle = c; g.beginPath(); for (var i = 0; i < 8; i++) { var a = i * PI / 4 + (rot || 0), k = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); g.fill(); }
  function piece(g, x, y, r, t) { var k = Math.abs(Math.cos(t * 3)) * 0.85 + 0.15; ovale(g, x, y, r * k, r, '#8a5a12'); ovale(g, x, y, r * k * 0.92, r * 0.92, '#ffc94a'); ovale(g, x, y, r * k * 0.62, r * 0.62, '#e79f1f'); ovale(g, x - r * k * 0.25, y - r * 0.32, r * k * 0.2, r * 0.16, '#fff4c9', -0.5); }
  function rubis(g, x, y, r, t) {
    halo(g, x, y, r * 2.4, ['rgba(255,70,110,.5)', 'rgba(255,70,110,0)']); var f = function (p, c) { g.fillStyle = c; g.beginPath(); p.forEach(function (q) { g.lineTo(x + q[0] * r, y + q[1] * r); }); g.closePath(); g.fill(); };
    f([[-0.62, -0.75], [0.62, -0.75], [1.05, -0.2], [0, 1.05], [-1.05, -0.2]], '#7d0c2d'); f([[-0.55, -0.65], [0.55, -0.65], [0.9, -0.2], [0, 0.88], [-0.9, -0.2]], '#ff3b6b'); f([[-0.55, -0.65], [0.55, -0.65], [0.36, -0.2], [-0.36, -0.2]], '#ff9db4'); f([[-0.36, -0.2], [0.36, -0.2], [0, 0.88]], '#ff6289'); f([[0.36, -0.2], [0.9, -0.2], [0, 0.88]], '#c91a48');
    var e = Math.sin(t * 4 + x); if (e > 0.6) etoile(g, x - r * 0.4, y - r * 0.6, r * (e - 0.6) * 1.8, '#fff', t);
  }
  function crane(g, x, y, r) { ovale(g, x, y, r, r * 0.92, '#fff'); boite(g, x - r * 0.52, y + r * 0.42, r * 1.04, r * 0.62, r * 0.16, '#fff'); rond(g, x - r * 0.4, y + r * 0.05, r * 0.27, '#10231f'); rond(g, x + r * 0.4, y + r * 0.05, r * 0.27, '#10231f'); g.fillStyle = '#10231f'; g.beginPath(); g.moveTo(x, y + r * 0.26); g.lineTo(x - r * 0.13, y + r * 0.5); g.lineTo(x + r * 0.13, y + r * 0.5); g.fill(); [-0.2, 0.06].forEach(function (k) { g.fillRect(x + k * r, y + r * 0.68, r * 0.1, r * 0.36); }); }
  // Des grains semés une fois pour toutes, les mêmes à chaque image.
  function semis(graine, n, f) { var r = Attention.tirage(graine); for (var i = 0; i < n; i++) f(r(), r(), r(), i); }

  // ---------- L'île au trésor ----------
  function contour(g, c, k, u) { g.beginPath(); for (var i = 0; i <= 120; i++) { var a = i / 120 * TAU, d = c(a) * k; g.lineTo((E.ILE.cx + Math.cos(a) * d * 68) * u, (E.ILE.cy + Math.sin(a) * d * 35) * u); } g.closePath(); }
  function palmier(g, x, y, u, penche, t) {
    ovale(g, x + u * 1.6, y + u * 0.3, u * 3.4, u * 1.1, 'rgba(60,40,10,.28)'); var hx = x + penche * u * 1.8, hy = y - u * 6.2; g.lineCap = 'round';
    g.strokeStyle = '#6b4320'; g.lineWidth = u * 0.95; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + penche * u * 0.2, y - u * 3.4, hx, hy); g.stroke(); g.strokeStyle = '#a06f38'; g.lineWidth = u * 0.4; g.beginPath(); g.moveTo(x - u * 0.15, y - u * 0.2); g.quadraticCurveTo(x + penche * u * 0.1, y - u * 3.4, hx - u * 0.12, hy); g.stroke();
    for (var i = 0; i < 8; i++) { var a = i / 8 * TAU + 0.3 + Math.sin(t * 1.3 + i + x) * 0.05, fx = hx + Math.cos(a) * u * 4.1, fy = hy + Math.sin(a) * u * 2.3 + u * 1.1; g.fillStyle = i % 2 ? '#2f9e5b' : '#1f7d49'; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(hx + Math.cos(a) * u * 2.3, hy + Math.sin(a) * u * 1.4 - u * 1.7, fx, fy); g.quadraticCurveTo(hx + Math.cos(a) * u * 1.8, hy + Math.sin(a) * u * 1.1 - u * 0.1, hx, hy); g.fill(); }
    rond(g, hx - u * 0.4, hy + u * 0.35, u * 0.48, '#5a3516'); rond(g, hx + u * 0.42, hy + u * 0.4, u * 0.48, '#6e441f');
  }
  function epave(g, x, y, u) {
    g.save(); g.translate(x, y); g.rotate(-0.16); ovale(g, 0, u * 2.6, u * 10, u * 2.2, 'rgba(10,60,70,.35)');
    g.fillStyle = '#4a2c14'; g.beginPath(); g.moveTo(-u * 9, -u * 1.6); g.quadraticCurveTo(-u * 7, u * 3.4, 0, u * 3.2); g.quadraticCurveTo(u * 6.4, u * 3, u * 8.6, -u * 2.8); g.lineTo(u * 5.6, -u * 1.2); g.lineTo(-u * 6, -u * 0.9); g.closePath(); g.fill();
    g.strokeStyle = '#7a4d26'; g.lineWidth = u * 0.36; [0.1, 1.1, 2.1].forEach(function (k) { g.beginPath(); g.moveTo(-u * (7.4 - k), u * k); g.quadraticCurveTo(0, u * (k + 1), u * (7 - k * 0.8), u * (k - 1.2)); g.stroke(); });
    ovale(g, u * 1.4, u * 1.2, u * 1.6, u * 1, '#1c0f06'); g.strokeStyle = '#5b3819'; g.lineWidth = u * 0.7; g.beginPath(); g.moveTo(-u * 1.6, -u); g.lineTo(-u * 0.4, -u * 9.4); g.stroke();
    g.fillStyle = '#efe3c4'; g.beginPath(); g.moveTo(-u * 0.6, -u * 9); g.quadraticCurveTo(u * 4.6, -u * 7.4, u * 4.2, -u * 4); g.lineTo(u * 2.6, -u * 4.8); g.lineTo(u * 1.6, -u * 3.2); g.lineTo(-u * 0.9, -u * 3.6); g.closePath(); g.fill(); crane(g, u * 1.4, -u * 6.1, u * 1); g.restore();
  }
  var MER = 46;
  function peindreIle(graine) {
    return function (g, large, haut) { // MER : la mer déborde de la carte, pour remplir n'importe quel écran
      var u = large / (160 + 2 * MER), L = 160 * u, c = E.cote(graine), i;
      g.fillStyle = degrade(g, 0, 0, 0, haut, ['#0f86a8', '#0b6e93', '#0a5a80']); g.fillRect(0, 0, large, haut);
      semis(graine + 1, 170, function (a, b, d) { ovale(g, a * large, b * haut, (4 + d * 9) * u, (0.3 + d * 0.5) * u, 'rgba(255,255,255,.07)'); }); g.translate(MER * u, MER * u);
      [[1.42, 'rgba(46,190,196,.35)'], [1.3, 'rgba(70,214,206,.5)'], [1.19, '#5fdccb'], [1.09, '#a9eed6']].forEach(function (x) { g.fillStyle = x[1]; contour(g, c, x[0], u); g.fill(); });
      g.fillStyle = '#c99a55'; contour(g, c, 1.035, u); g.fill(); g.save(); contour(g, c, 1, u); g.clip(); g.fillStyle = degrade(g, 0, 10 * u, 0, 84 * u, ['#ffe9b0', '#f8d68d', '#e8b868']); g.fillRect(0, 0, L, L);
      semis(graine + 2, 900, function (a, b, d) { g.fillStyle = d < 0.5 ? 'rgba(140,90,30,.16)' : 'rgba(255,255,255,.28)'; g.fillRect(a * L, b * 90 * u, (0.25 + d * 0.35) * u, 0.3 * u); });
      semis(graine + 3, 26, function (a, b, d) { g.strokeStyle = 'rgba(176,120,50,.25)'; g.lineWidth = 0.5 * u; g.beginPath(); g.arc(a * L, b * 90 * u, (5 + d * 6) * u, PI * 1.1, PI * 1.8); g.stroke(); }); // les rides du sable
      semis(graine + 4, 16, function (a, b, d) { var x = E.ILE.cx + (a - 0.5) * 100, y = E.ILE.cy + (b - 0.5) * 46; if (E.rayon(c, x, y) > 0.85) return; for (i = 0; i < 5; i++) { g.strokeStyle = i % 2 ? '#5aa44e' : '#3f8a3f'; g.lineWidth = 0.45 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(x * u, y * u); g.quadraticCurveTo((x + (i - 2) * 0.5) * u, (y - 1.4) * u, (x + (i - 2) * 1.1) * u, (y - 1.5 - d) * u); g.stroke(); } });
      semis(graine + 5, 12, function (a, b, d) { var q = a * TAU, k = c(q) * (0.9 + b * 0.05), x = (E.ILE.cx + Math.cos(q) * k * 68) * u, y = (E.ILE.cy + Math.sin(q) * k * 35) * u; if (d < 0.5) etoile(g, x, y, 1.2 * u, '#ff8a6b', a); else { ovale(g, x, y, 1.5 * u, 1.1 * u, '#8d8577'); ovale(g, x - 0.3 * u, y - 0.3 * u, 1 * u, 0.6 * u, '#b5ac9c'); } });
      g.restore(); epave(g, 17 * u, 21 * u, u * 1.05);
      var rx = 148 * u, ry = 20 * u; ovale(g, rx, ry + 5 * u, 9 * u, 2.4 * u, 'rgba(10,60,70,.35)'); g.fillStyle = '#5c6a6b'; g.beginPath(); g.moveTo(rx - 7 * u, ry + 5 * u); g.quadraticCurveTo(rx - 8 * u, ry - 8 * u, rx, ry - 9 * u); g.quadraticCurveTo(rx + 8 * u, ry - 8 * u, rx + 7 * u, ry + 5 * u); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.ellipse(rx - 2 * u, ry - 5 * u, 4 * u, 3 * u, -0.4, 0, TAU); g.fill();
      ovale(g, rx - 2.7 * u, ry - 2 * u, 1.9 * u, 2.1 * u, '#1d2a2c'); ovale(g, rx + 2.7 * u, ry - 2 * u, 1.9 * u, 2.1 * u, '#1d2a2c'); g.fillStyle = '#1d2a2c'; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - u, ry + 1.8 * u); g.lineTo(rx + u, ry + 1.8 * u); g.fill();
    };
  }
  var PALMES = [[0.72, 2.5, 1], [0.8, 3.6, -1], [0.76, 5.4, 1], [0.84, 0.35, -1], [0.7, 4.5, 1]];
  function trou(g, x, y, u, quoi) { ovale(g, x, y + 0.9 * u, 3.1 * u, 1.7 * u, '#d29f55'); ovale(g, x, y + 0.7 * u, 2.2 * u, 1.15 * u, '#8a5a26'); ovale(g, x, y + 1 * u, 1.8 * u, 0.8 * u, quoi === 'baril' ? '#1c1c1c' : '#5e3a15'); }
  function coffre(g, x, y, u, grand) { var k = grand ? 1.7 : 1; boite(g, x - 2.2 * u * k, y - 2 * u * k, 4.4 * u * k, 2.7 * u * k, 0.4 * u, '#5b3113'); boite(g, x - 2 * u * k, y - 1.8 * u * k, 4 * u * k, 2.3 * u * k, 0.3 * u, '#9a5a22'); boite(g, x - 2.4 * u * k, y - 3 * u * k, 4.8 * u * k, 1.4 * u * k, 0.6 * u * k, '#7a4418'); g.fillStyle = '#ffc94a'; g.fillRect(x - 0.45 * u * k, y - 3 * u * k, 0.9 * u * k, 3.6 * u * k); rond(g, x, y - 1.3 * u * k, 0.55 * u * k, '#fff1b8'); }
  function croix(g, x, y, u, t) { halo(g, x, y, (11 + Math.sin(t * 5) * 1.5) * u, ['rgba(255,214,90,.75)', 'rgba(255,214,90,0)']); g.save(); g.translate(x, y); g.scale(1, 0.75); g.lineCap = 'round'; [['#7b1212', 2.6], ['#ff3d2e', 1.7]].forEach(function (c) { g.strokeStyle = c[0]; g.lineWidth = c[1] * u; g.beginPath(); g.moveTo(-3.4 * u, -3.4 * u); g.lineTo(3.4 * u, 3.4 * u); g.moveTo(3.4 * u, -3.4 * u); g.lineTo(-3.4 * u, 3.4 * u); g.stroke(); }); g.restore(); }
  // Un explorateur : son jeton sur deux jambes, et une pelle quand il creuse. etat : 0 marche, 1 creuse, 2 assommé.
  function explorateur(g, x, y, u, j, t, etat, marche) {
    var pas = marche ? Math.sin(t * 15) : 0, saut = marche ? Math.abs(Math.sin(t * 15)) * 0.5 * u : 0; ovale(g, x, y + 0.5 * u, 2.5 * u, 0.95 * u, 'rgba(70,40,5,.35)'); g.lineCap = 'round'; g.strokeStyle = '#10231f'; g.lineWidth = 0.8 * u;
    [-1, 1].forEach(function (k) { g.beginPath(); g.moveTo(x + k * 0.8 * u, y - 1.6 * u - saut); g.lineTo(x + (k * 0.9 + pas * k * 0.7) * u, y + 0.2 * u); g.stroke(); });
    if (etat === 1) { var a = Math.sin(t * 22) * 0.5 + 0.7; g.save(); g.translate(x + 2 * u, y - 2.6 * u); g.rotate(a); g.strokeStyle = '#8a5a26'; g.lineWidth = 0.55 * u; g.beginPath(); g.moveTo(0, -2.4 * u); g.lineTo(0, 2.4 * u); g.stroke(); boite(g, -0.95 * u, 1.9 * u, 1.9 * u, 2 * u, 0.7 * u, '#dfe6e6'); g.restore(); for (var i = 0; i < 6; i++) { var q = (t * 2.2 + i / 6) % 1, d = (i % 2 ? 1 : -1) * (1 + i * 0.5); rond(g, x + d * q * 2.6 * u, y - (q * 7 - q * q * 8) * u, 0.42 * u, i % 2 ? '#d9a75a' : '#b67e36'); } }
    var ty = y - 4 * u - saut; if (etat === 2) { g.save(); g.translate(x, ty); g.rotate(Math.sin(t * 9) * 0.25); jeton(g, 0, 0, 2.6 * u, { couleur: '#3b3b3b', emoji: j.emoji }); g.restore(); for (i = 0; i < 3; i++) { var b = t * 5 + i * 2.1; etoile(g, x + Math.cos(b) * 3.4 * u, ty - 2.6 * u + Math.sin(b) * 1 * u, 0.95 * u, '#ffe36b', b); } }
    else { g.save(); g.translate(x, ty); g.rotate(pas * 0.08); jeton(g, 0, 0, 2.6 * u, j); g.restore(); }
  }
  // e : { graine, dugs:[{x,y,quoi,age}], grand:{x,y}|null, joueurs:[{j,x,y,etat,marche}], moi, camera:{x,y,l}|null, dessous(g,u) }
  function ile(g, L, H, t, e) {
    var cam = e.camera, u = cam ? L / cam.l : Math.min(L / 158, H / 92), ox = cam ? L / 2 - cam.x * u : (L - 160 * u) / 2, oy = cam ? H / 2 - cam.y * u : (H - 92 * u) / 2, k = Math.min(1, 2600 / (252 * u)), f = fond('ile' + e.graine, 252 * u * k, 182 * u * k, peindreIle(e.graine)), c = e.cote || (e.cote = E.cote(e.graine));
    g.fillStyle = '#0b6e93'; g.fillRect(0, 0, L, H); g.save(); g.translate(ox, oy); g.drawImage(f, 0, 0, 1, f.height, -ox, -MER * u, L, 182 * u); g.drawImage(f, -MER * u, -MER * u, 252 * u, 182 * u);
    for (var v = 0; v < 2; v++) { var q = (t * 0.22 + v / 2) % 1; g.strokeStyle = 'rgba(255,255,255,' + (0.75 * Math.sin(q * PI)).toFixed(2) + ')'; g.lineWidth = (1.1 - q * 0.6) * u; contour(g, c, 1.17 - q * 0.135, u); g.stroke(); }
    if (e.dessous) e.dessous(g, u);
    (e.trous || []).forEach(function (o) { trou(g, o.x * u, o.y * u, u, o.quoi); });
    if (e.grand) croix(g, e.grand.x * u, e.grand.y * u, u, t);
    // Du fond vers l'avant : palmiers et explorateurs se cachent les uns les autres.
    var l = PALMES.map(function (p) { var d = c(p[1]) * p[0]; return { y: E.ILE.cy + Math.sin(p[1]) * d * 35, x: E.ILE.cx + Math.cos(p[1]) * d * 68, k: p[2] }; }).concat(e.joueurs); l.sort(function (a, b) { return a.y - b.y; });
    l.forEach(function (o) { if (o.j) explorateur(g, o.x * u, o.y * u, u * (e.taille || 1), o.j, t + (o.j.id === e.moi ? 0 : o.x), o.etat, o.marche); else { if (cam) g.globalAlpha = Math.hypot(o.x - cam.x, o.y - 5 - cam.y) < 7 ? 0.4 : 1; palmier(g, o.x * u, o.y * u, u * 1.35, o.k, t); g.globalAlpha = 1; } });
    if (e.noms) e.joueurs.forEach(function (o) { nom(g, o.j.nom, o.x * u, (o.y - 8.4) * u, 2.5 * u); });
    (e.trous || []).forEach(function (o) { // ce qui vient de sortir du sable
      if (o.age === undefined || o.age > 1.5) return; var k = Math.min(1, o.age * 3.5), y = o.y - 3 - k * 6 - o.age * 1.5; g.globalAlpha = Math.min(1, (1.5 - o.age) * 2.5);
      if (o.quoi === 'baril') { if (o.age < 0.5) { halo(g, o.x * u, (o.y - 2) * u, (6 + o.age * 26) * u, ['rgba(255,240,170,.95)', 'rgba(255,120,40,.8)', 'rgba(60,20,10,0)']); } for (var i = 0; i < 7; i++) rond(g, (o.x + Math.cos(i * 0.9) * o.age * 7) * u, (o.y - 3 - o.age * 6 + Math.sin(i * 0.9) * 3) * u, (2.6 - o.age * 0.8) * u, 'rgba(40,36,34,.6)'); }
      else if (o.quoi === 'piece') piece(g, o.x * u, y * u, 2.3 * u, o.age * 2); else coffre(g, o.x * u, (y + 1) * u, u * k * 1.15, o.quoi === 'grand');
      var p = E.ENFOUIS[o.quoi].points; texte(g, p > 0 ? '+' + p : '−' + -p, o.x * u, (y - 7) * u, (o.quoi === 'grand' ? 7 : 4.6) * u, p > 0 ? '#ffe36b' : '#ff6a4d', '#10231f'); g.globalAlpha = 1;
    });
    g.restore();
  }
  // Le radar : un écran rond, un balayage, et un point par chose enterrée, plus vif quand l'aiguille vient de passer.
  // e : { points:[{dx,dy,d,quoi}] en unités d'île, portee, revele, j, creuse (0 à 1), etat, seul }
  function radar(g, x, y, R, t, e) {
    g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); if (e.seul) { rond(g, x, y, R * 1.06, '#7a5a24'); rond(g, x, y, R * 1.03, '#e3b45a'); rond(g, x, y, R * 1.0, '#0a2b25'); } g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip();
    var a = t * 3.2 % TAU, i; if (!e.seul) { g.fillStyle = 'rgba(16,35,31,.13)'; g.fillRect(x - R, y - R, R * 2, R * 2); } if (e.seul) { halo(g, x, y, R, ['#1d6b55', '#0f3f35', '#0a2b25']); g.strokeStyle = 'rgba(127,216,180,.3)'; g.lineWidth = R * 0.008; [0.33, 0.66, 0.98].forEach(function (k) { g.beginPath(); g.arc(x, y, R * k, 0, TAU); g.stroke(); }); g.beginPath(); g.moveTo(x - R, y); g.lineTo(x + R, y); g.moveTo(x, y - R); g.lineTo(x, y + R); g.stroke(); }
    for (i = 0; i < 10; i++) { g.fillStyle = 'rgba(' + (e.seul ? '127,255,200,' : '255,255,255,') + (0.16 * (1 - i / 10)).toFixed(3) + ')'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, a - (i + 1) * 0.09, a - i * 0.09); g.fill(); }
    e.points.forEach(function (o) {
      var k = R / e.portee, px = x + o.dx * k, py = y + o.dy * k, b = Math.atan2(o.dy, o.dx), vieux = ((a - b) % TAU + TAU) % TAU / TAU, f = o.quoi === 'grand' ? 1 : 1 - vieux * 0.62, pres = o.d < e.revele, r = R * (o.quoi === 'coffre' ? 0.075 : 0.058);
      if (o.d > e.portee && o.quoi !== 'grand') return;
      if (o.quoi === 'grand') { if (o.d > e.portee) { px = x + Math.cos(b) * R * 0.86; py = y + Math.sin(b) * R * 0.86; } croix(g, px, py, R * 0.022, t); return; }
      if (pres && o.quoi === 'baril') { px += Math.sin(t * 60 + o.dx) * R * 0.014; py += Math.cos(t * 53) * R * 0.014; halo(g, px, py, r * 3, ['rgba(255,60,40,.85)', 'rgba(255,60,40,0)']); rond(g, px, py, r * 1.5, '#e02a1c'); crane(g, px, py - r * 0.12, r * 0.8); return; }
      g.globalAlpha = f; if (!e.seul && !pres) { rond(g, px, py, r * 1.25, '#10231f'); rond(g, px, py, r * 1.02, '#ffc94a'); } halo(g, px, py, r * 2.8, ['rgba(255,220,110,.8)', 'rgba(255,220,110,0)']); if (pres) { if (o.quoi === 'coffre') coffre(g, px, py + r * 0.7, r * 0.55); else piece(g, px, py, r * 1.05, t); } else rond(g, px, py, r * 0.75, '#ffe9a0'); g.globalAlpha = 1;
    });
    g.restore(); if (e.creuse > 0) { g.lineCap = 'round'; g.lineWidth = R * 0.07; g.strokeStyle = 'rgba(16,35,31,.6)'; g.beginPath(); g.arc(x, y, R * 0.27, 0, TAU); g.stroke(); g.strokeStyle = '#ffc94a'; g.beginPath(); g.arc(x, y, R * 0.27, -PI / 2, -PI / 2 + TAU * e.creuse); g.stroke(); }
    if (e.seul) jeton(g, x, y, R * 0.13, e.etat === 2 ? { couleur: '#3b3b3b', emoji: '💫' } : e.j);
  }

  // ---------- Nuit de pêche ----------
  // Une coupe de l'eau : le ciel et la jetée en haut, les profondeurs en dessous. EAU : la part de l'écran où commence l'eau.
  var EAU = 0.4;
  function peindreNuit(g, L, H) {
    var e = H * EAU; g.fillStyle = degrade(g, 0, 0, 0, e, ['#0b1433', '#1d2a5e', '#4a3f7d', '#c26d7c']); g.fillRect(0, 0, L, e + 2);
    semis(11, 90, function (a, b, d) { rond(g, a * L, b * e * 0.75, (0.4 + d) * H * 0.0018, 'rgba(255,255,255,' + (0.3 + d * 0.7).toFixed(2) + ')'); });
    var mx = L * 0.78, my = e * 0.36, m = H * 0.062; halo(g, mx, my, m * 4.5, ['rgba(255,244,210,.5)', 'rgba(255,244,210,.12)', 'rgba(255,244,210,0)']); rond(g, mx, my, m, '#fff3cf'); rond(g, mx - m * 0.3, my - m * 0.2, m * 0.2, '#ecd9a8'); rond(g, mx + m * 0.35, my + m * 0.3, m * 0.14, '#ecd9a8'); rond(g, mx + m * 0.1, my - m * 0.5, m * 0.1, '#ecd9a8');
    [['#2f2a5c', 0.3, 0.012, 3], ['#1b1f46', 0.17, 0.016, 9]].forEach(function (c) { g.fillStyle = c[0]; g.beginPath(); g.moveTo(0, e); for (var x = 0; x <= 60; x++) g.lineTo(x / 60 * L, e - H * (c[1] * 0.4 + Math.sin(x * 0.31 + c[3]) * 0.022 + Math.sin(x * 0.83 + c[3] * 2) * c[2])); g.lineTo(L, e); g.fill(); });
    g.fillStyle = '#e9e2d0'; g.fillRect(L * 0.095, e - H * 0.165, H * 0.022, H * 0.1); g.fillStyle = '#ff6a4d'; g.fillRect(L * 0.095, e - H * 0.135, H * 0.022, H * 0.022); boite(g, L * 0.095 - H * 0.005, e - H * 0.185, H * 0.032, H * 0.024, 2, '#10231f'); halo(g, L * 0.095 + H * 0.011, e - H * 0.175, H * 0.07, ['rgba(255,236,150,.9)', 'rgba(255,236,150,0)']);
    g.fillStyle = degrade(g, 0, e, 0, H, ['#1c6f86', '#11506f', '#0b3355', '#071c37']); g.fillRect(0, e, L, H - e);
    for (var i = 0; i < 5; i++) { var x0 = L * (0.1 + i * 0.2); g.fillStyle = degrade(g, 0, e, 0, H * 0.95, ['rgba(190,235,255,.13)', 'rgba(190,235,255,0)']); g.beginPath(); g.moveTo(x0, e); g.lineTo(x0 + L * 0.05, e); g.lineTo(x0 - L * 0.04, H); g.lineTo(x0 - L * 0.14, H); g.fill(); }
    g.fillStyle = '#0b2136'; g.beginPath(); g.moveTo(0, H); for (i = 0; i <= 40; i++) g.lineTo(i / 40 * L, H * (0.95 - 0.018 * Math.sin(i * 0.7) - 0.012 * Math.sin(i * 1.9))); g.lineTo(L, H); g.fill();
    semis(21, Math.round(L / H * 12), function (a, b, d) { g.strokeStyle = d < 0.5 ? '#135a4a' : '#1a7358'; g.lineWidth = H * 0.008; g.lineCap = 'round'; var x = a * L; g.beginPath(); g.moveTo(x, H * 0.96); g.bezierCurveTo(x - H * 0.03, H * 0.9, x + H * 0.03, H * 0.87, x + (b - 0.5) * H * 0.04, H * (0.88 - d * 0.07)); g.stroke(); });
  }
  function jetee(g, L, H) { // les planches où l'on est assis
    var y = H * EAU - H * 0.085, i; g.fillStyle = '#2b1a10'; for (i = 0; i < L / (H * 0.32); i++) g.fillRect(H * (0.1 + i * 0.32), y, H * 0.026, H * 0.19); g.fillStyle = '#6b4526'; g.fillRect(0, y - H * 0.006, L, H * 0.034); g.fillStyle = '#8d6036'; g.fillRect(0, y - H * 0.006, L, H * 0.009); g.fillStyle = 'rgba(20,10,4,.4)'; for (i = 0; i < L / (H * 0.09); i++) g.fillRect(i * H * 0.09, y - H * 0.006, 2, H * 0.034);
  }
  var ROBES = { petit: ['#ffb14a', '#ff8a3d', 0.032], moyen: ['#7fe0c0', '#36a78c', 0.05], gros: ['#c3a6ff', '#7a5bd1', 0.082] };
  function poisson(g, x, y, r, quoi, t, sens, rot) {
    if (quoi === 'meduse') return meduse(g, x, y, r, t); var c = ROBES[quoi]; g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(sens || 1, 1); var q = Math.sin(t * 9) * 0.3;
    g.fillStyle = c[1]; g.beginPath(); g.moveTo(-r * 0.8, 0); g.lineTo(-r * 1.6, -r * (0.62 + q * 0.4)); g.quadraticCurveTo(-r * 1.3, 0, -r * 1.6, r * (0.62 - q * 0.4)); g.fill(); g.beginPath(); g.moveTo(-r * 0.4, -r * 0.5); g.quadraticCurveTo(0, -r * 1.15, r * 0.4, -r * 0.45); g.fill();
    ovale(g, 0, 0, r, r * 0.62, c[0]); g.save(); g.beginPath(); g.ellipse(0, 0, r, r * 0.62, 0, 0, TAU); g.clip(); ovale(g, 0, r * 0.5, r, r * 0.4, 'rgba(255,255,255,.35)'); g.strokeStyle = c[1]; g.lineWidth = r * 0.1; [-0.45, -0.12].forEach(function (k) { g.beginPath(); g.arc(k * r - r * 0.4, 0, r * 0.6, -0.8, 0.8); g.stroke(); }); g.restore();
    ovale(g, -r * 0.05, r * 0.14, r * 0.3, r * 0.16, c[1], 0.4 + q); rond(g, r * 0.52, -r * 0.13, r * 0.19, '#fff'); rond(g, r * 0.57, -r * 0.12, r * 0.1, '#10231f');
    if (quoi === 'gros') { g.fillStyle = '#fff'; [0.62, 0.75, 0.87].forEach(function (k) { g.beginPath(); g.moveTo(k * r, r * 0.16); g.lineTo((k + 0.05) * r, r * 0.34); g.lineTo((k + 0.11) * r, r * 0.12); g.fill(); }); g.strokeStyle = '#4c3596'; g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(r * 0.32, -r * 0.42); g.lineTo(r * 0.68, -r * 0.3); g.stroke(); } g.restore();
  }
  function eclair(g, x0, y0, x1, y1, t, l, c) { var n = 6, i; g.strokeStyle = c || '#fff7a8'; g.lineWidth = l; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); for (i = 1; i < n; i++) { var k = i / n, d = Math.sin(i * 12.9 + Math.floor(t * 14) * 7.7) * Math.hypot(x1 - x0, y1 - y0) * 0.13; g.lineTo(x0 + (x1 - x0) * k + d, y0 + (y1 - y0) * k + d * 0.3); } g.lineTo(x1, y1); g.stroke(); }
  function meduse(g, x, y, r, t) { // la méduse électrique : tout en elle dit de ne pas toucher
    halo(g, x, y, r * 3, ['rgba(255,70,190,.6)', 'rgba(255,70,190,0)']); var b = 1 + Math.sin(t * 5) * 0.09; g.lineCap = 'round'; for (var i = 0; i < 5; i++) { g.strokeStyle = i % 2 ? '#ff7ad0' : '#ffb3e6'; g.lineWidth = r * 0.13; var x0 = x + (i - 2) * r * 0.38; g.beginPath(); g.moveTo(x0, y); g.bezierCurveTo(x0 + Math.sin(t * 4 + i) * r * 0.5, y + r * 0.7, x0 - Math.sin(t * 4 + i) * r * 0.5, y + r * 1.2, x0 + Math.sin(t * 3 + i) * r * 0.3, y + r * 1.8); g.stroke(); }
    g.fillStyle = '#d82a9c'; g.beginPath(); g.ellipse(x, y, r * b, r * 0.95 / b, 0, PI, TAU); g.quadraticCurveTo(x + r * 0.5, y + r * 0.28, x, y + r * 0.12); g.quadraticCurveTo(x - r * 0.5, y + r * 0.28, x - r * b, y); g.fill(); ovale(g, x - r * 0.35, y - r * 0.5, r * 0.24, r * 0.13, 'rgba(255,255,255,.65)', -0.5); crane(g, x, y - r * 0.42, r * 0.3);
    if (Math.sin(t * 7) > 0) { eclair(g, x - r, y - r * 0.3, x - r * 2.1, y + r * 0.2, t, r * 0.1); eclair(g, x + r, y - r * 0.3, x + r * 2, y - r * 0.6, t + 1, r * 0.1); }
  }
  // Un poste de pêche. o : { x, k (taille), j, etat (nom), quoi, part (0 à 1), t (depuis le début de l'état), depuis, grand }
  function poste(g, L, H, t, o) {
    var e = H * EAU, u = H * (o.k || 1), x = o.x, py = e - H * 0.085, by = e, etat = o.etat, quoi = o.quoi, tire = etat === 'mouline' || etat === 'colere', bx = x + u * 0.09, tx = x + u * 0.085, ty = py - u * (tire ? 0.12 : 0.165), age = o.age || 0;
    var plie = tire ? (etat === 'colere' ? 0.075 : 0.045) + Math.sin(t * 24) * 0.006 : 0;
    // ce qui rôde sous l'eau
    var r = quoi === 'meduse' ? 0.036 * u : (ROBES[quoi] || ROBES.petit)[2] * u, fond1 = H * (0.72 + 0.05 * Math.sin(x)), fy, fx = bx, rot = 0, sens = 1;
    if (etat === 'attend') { var v = Math.min(1, age / 1.6); fy = fond1 + (e + u * 0.12 - fond1) * v; fx = bx + Math.sin(t * 1.3 + x) * u * 0.08 * (1.4 - v); sens = Math.cos(t * 1.3 + x) > 0 ? 1 : -1; } else if (etat === 'touche') { fy = e + u * 0.105; fx = bx - r * 0.9; } else if (etat === 'plonge') { fy = e + u * 0.15 + Math.sin(t * 14) * u * 0.006; fx = bx - r * 0.75; }
    else if (tire) { fy = fond1 + (e + u * 0.05 - fond1) * o.part; fx = bx + (etat === 'colere' ? Math.sin(t * 17) * u * 0.045 : Math.sin(t * 5) * u * 0.014); rot = -1.2 + (etat === 'colere' ? Math.sin(t * 20) * 0.5 : 0); } else if (etat === 'seau') { var s = Math.min(1, age / 0.6); fx = bx + (x - u * 0.075 - bx) * s; fy = e - Math.sin(s * PI) * u * 0.2 - s * u * 0.09; rot = -1.2 - s * 4; r *= 1 - s * 0.3; }
    else if (etat === 'fuite') { fy = e + u * 0.12 + age * u * 0.35; fx = bx + age * age * u * 0.6; } else if (etat === 'choc') { fy = e + u * 0.1; fx = bx; }
    if (fy < H * 1.05 && !(etat === 'fuite' && age > 1)) { if (etat === 'attend') g.globalAlpha = 0.35 + 0.5 * Math.min(1, age / 1.6); poisson(g, fx, fy, r, quoi, t, sens, rot); g.globalAlpha = 1; }
    // la ligne et le bouchon
    var bas = etat === 'plonge' ? u * 0.05 : etat === 'touche' ? u * 0.013 * (1 + Math.sin(t * 40)) : Math.sin(t * 2.2 + x) * u * 0.004, fin = tire || etat === 'seau' ? [fx, fy - (etat === 'seau' ? 0 : r)] : [bx, by + bas]; g.strokeStyle = etat === 'colere' ? '#ff6a4d' : 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1, u * 0.0025); g.beginPath(); g.moveTo(tx + u * 0.05, ty + plie * u * 1.3); if (tire) g.lineTo(fin[0], fin[1]); else g.quadraticCurveTo(bx + u * 0.03, by - u * 0.04, fin[0], fin[1]); g.stroke();
    if (!tire && etat !== 'seau') { var fb = u * 0.017; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(bx, by + bas); g.lineTo(bx, e + u * 0.1); g.stroke(); ovale(g, bx, by + bas, fb * 0.8, fb * 1.2, '#f6efdc'); g.save(); g.beginPath(); g.rect(bx - fb * 2, by + bas - fb * 2, fb * 4, fb * 2); g.clip(); ovale(g, bx, by + bas, fb * 0.8, fb * 1.2, '#ff3d2e'); g.restore(); g.strokeStyle = '#ff3d2e'; g.lineWidth = u * 0.004; g.beginPath(); g.moveTo(bx, by + bas - fb); g.lineTo(bx, by + bas - fb * 2.2); g.stroke(); }
    if (etat === 'touche' || etat === 'plonge' || tire) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = u * 0.004; for (var i = 0; i < (etat === 'touche' ? 1 : 3); i++) { var q = (t * 1.8 + i / 3) % 1; g.globalAlpha = 1 - q; g.beginPath(); g.ellipse(bx, e + 2, u * (0.02 + q * 0.06), u * (0.005 + q * 0.012), 0, 0, TAU); g.stroke(); } g.globalAlpha = 1; if (etat === 'plonge') for (i = 0; i < 5; i++) { q = (t * 2 + i / 5) % 1; rond(g, bx + (i - 2) * u * 0.016 * (1 + q), e - (q - q * q) * u * 0.17, u * 0.0055 * (1.2 - q), 'rgba(230,250,255,.9)'); } }
    // le pêcheur, ses jambes qui pendent, sa canne et son seau
    g.lineCap = 'round'; g.strokeStyle = '#10231f'; g.lineWidth = u * 0.016; [-1, 1].forEach(function (k) { g.beginPath(); g.moveTo(x + k * u * 0.014, py - u * 0.004); g.lineTo(x + k * u * 0.017, py + u * 0.045 + Math.sin(t * 2 + k + x) * u * 0.006); g.stroke(); });
    boite(g, x - u * 0.108, py - u * 0.052, u * 0.05, u * 0.05, u * 0.008, '#8fa3ad'); boite(g, x - u * 0.112, py - u * 0.056, u * 0.058, u * 0.01, u * 0.004, '#c7d4da');
    g.strokeStyle = '#d9a45a'; g.lineWidth = u * 0.009; g.beginPath(); g.moveTo(x + u * 0.018, py - u * 0.035); g.quadraticCurveTo(x + u * 0.07, py - u * 0.13 + (tire ? u * 0.03 : 0), tx + u * 0.05, ty + plie * u * 1.3); g.stroke(); rond(g, x + u * 0.03, py - u * 0.052, u * 0.012, '#10231f');
    if (etat === 'choc') { g.save(); g.translate(x + Math.sin(t * 70) * u * 0.006, py - u * 0.045); jeton(g, 0, 0, u * 0.043, { couleur: Math.sin(t * 40) > 0 ? '#fff7a8' : '#3b3b3b', emoji: o.j.emoji }); g.restore(); eclair(g, fx, fy, x, py - u * 0.05, t, u * 0.007); eclair(g, fx + u * 0.02, fy, x + u * 0.02, py - u * 0.08, t + 2, u * 0.004, '#ff9ae0'); } else jeton(g, x, py - u * 0.045 + (tire ? Math.sin(t * 20) * u * 0.003 : 0), u * 0.043, o.j);
  }
  // e : { postes: [...] }
  function peche(g, L, H, t, e) {
    g.drawImage(fond('nuit', L, H, peindreNuit), 0, 0, L, H); var y = H * EAU, i, a = Math.sin(t * 0.5); g.save(); g.beginPath(); g.rect(0, 0, L, y); g.clip(); g.globalAlpha = 0.16; g.fillStyle = '#ffec96'; g.beginPath(); g.moveTo(L * 0.1, y - H * 0.175); g.lineTo(L * (0.1 + a), y - H * 0.33); g.lineTo(L * (0.1 + a), y - H * 0.2); g.fill(); g.restore();
    for (i = 0; i < 9; i++) { var q = (t * 0.09 + i * 0.37) % 1; rond(g, L * ((i * 0.618) % 1) + Math.sin(t * 2 + i) * H * 0.008, H * (0.95 - q * 0.53), H * 0.0045 * (1 + q), 'rgba(200,240,255,.35)'); }
    jetee(g, L, H); (e.postes || []).forEach(function (o) { poste(g, L, H, t, o); });
    g.fillStyle = 'rgba(255,240,205,.5)'; for (i = 0; i < 7; i++) { var l = H * (0.05 + 0.03 * Math.sin(t * 1.5 + i * 2)); g.fillRect(L * 0.78 - l / 2 + Math.sin(t + i) * H * 0.012, y + H * (0.006 + i * 0.011), l, H * 0.0035); } g.strokeStyle = 'rgba(210,245,255,.75)'; g.lineWidth = H * 0.0045; g.beginPath(); for (i = 0; i <= 50; i++) g.lineTo(i / 50 * L, y + Math.sin(i * 0.8 + t * 2) * H * 0.0035); g.stroke();
    if (e.noms) e.postes.forEach(function (o) { nom(g, o.j.nom, o.x, y - H * 0.085 - H * 0.118 * o.k, H * 0.026 * Math.max(0.8, o.k)); });
  }
  // Le moulinet : on tourne le doigt autour. tours : combien il a déjà tourné. etat : 'repos', 'mouline', 'colere'.
  function moulinet(g, x, y, R, tours, etat, part) {
    var c = etat === 'colere' ? '#ff5a3d' : etat === 'mouline' ? '#ffc94a' : '#6c8f86', i; rond(g, x, y, R, '#0a1915'); g.lineWidth = R * 0.09; g.strokeStyle = 'rgba(246,239,220,.16)'; g.beginPath(); g.arc(x, y, R * 0.93, 0, TAU); g.stroke(); if (part) { g.lineCap = 'round'; g.strokeStyle = '#7fd8b4'; g.beginPath(); g.arc(x, y, R * 0.93, -PI / 2, -PI / 2 + TAU * part); g.stroke(); }
    rond(g, x, y, R * 0.8, nuance(c, -0.45)); rond(g, x, y, R * 0.74, c); g.save(); g.translate(x, y); g.rotate(tours * TAU); for (i = 0; i < 6; i++) { g.rotate(TAU / 6); rond(g, 0, -R * 0.47, R * 0.12, nuance(c, -0.45)); } g.lineCap = 'round'; g.strokeStyle = '#f6efdc'; g.lineWidth = R * 0.12; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * 0.6); g.stroke(); rond(g, 0, -R * 0.6, R * 0.19, '#10231f'); rond(g, 0, -R * 0.62, R * 0.14, '#ff6a4d'); g.restore(); rond(g, x, y, R * 0.16, '#10231f');
  }

  // ---------- La pression parfaite ----------
  var ROBE_BIERE = [['#ffcf4a', '#e89a12'], ['#f0a035', '#b45d12'], ['#8a4318', '#4a1e0a'], ['#ffd977', '#eeb12f']];
  function peindreBar(g, L, H) {
    g.fillStyle = degrade(g, 0, 0, 0, H, ['#2a130b', '#4a2413', '#3a1a0e']); g.fillRect(0, 0, L, H); g.fillStyle = 'rgba(0,0,0,.18)'; for (var i = 0; i < L / (H * 0.1); i++) g.fillRect(i * H * 0.1, 0, H * 0.004, H);
    semis(31, 34, function (a, b, d) { var c = ['255,180,80', '255,110,70', '120,220,180', '255,220,140'][Math.floor(d * 4)], r = H * (0.02 + d * 0.05); halo(g, a * L, b * H * 0.6, r, ['rgba(' + c + ',.42)', 'rgba(' + c + ',.26)', 'rgba(' + c + ',0)']); });
    [0.2, 0.42].forEach(function (y, k) { g.fillStyle = '#1b0c06'; g.fillRect(0, H * y, L, H * 0.016); g.fillStyle = '#7b4a24'; g.fillRect(0, H * y - H * 0.004, L, H * 0.006); semis(40 + k, Math.round(L / H * 13), function (a, b, d) { var l = H * (0.026 + b * 0.014), h1 = H * (0.075 + d * 0.06), x = a * L, c = ['#2f7d5a', '#7d2f3a', '#a8752a', '#35566e'][Math.floor(d * 4)]; g.globalAlpha = 0.62; boite(g, x, H * y - h1 * 0.68, l, h1 * 0.68, l * 0.2, c); g.fillStyle = c; g.fillRect(x + l * 0.34, H * y - h1, l * 0.32, h1 * 0.4); g.fillStyle = 'rgba(255,240,200,.55)'; g.fillRect(x + l * 0.12, H * y - h1 * 0.42, l * 0.76, h1 * 0.2); g.globalAlpha = 1; }); });
  }
  // Un verre debout au point (x, y), le milieu du fond, haut de h. angle en degrés : le verre penche, la bière reste à plat.
  // o : { v (numéro du verre), n, m, trait, teinte, angle, tourne (vrai : le dessin penche aussi) }
  function verreDe(g, x, y, h, t, o) {
    var v = E.VERRES[o.v], ht = h * v.h, a = (o.angle || 0) * PI / 180, i, N = 22, demi = h * 0.3, c = ROBE_BIERE[o.teinte || 0]; g.save(); g.translate(x, y); g.rotate(a);
    function paroi(k) { g.beginPath(); for (i = 0; i <= N; i++) g.lineTo(-E.largeur(v, i / N) * demi * k, -ht * i / N); for (i = N; i >= 0; i--) g.lineTo(E.largeur(v, i / N) * demi * k, -ht * i / N); g.closePath(); }
    if (v.pied) { g.fillStyle = 'rgba(225,240,245,.5)'; g.fillRect(-h * 0.018, 0, h * 0.036, h * 0.15); ovale(g, 0, h * 0.155, demi * 0.72, h * 0.022, 'rgba(225,240,245,.65)'); }
    if (v.anse) { g.strokeStyle = 'rgba(220,238,245,.55)'; g.lineWidth = h * 0.05; g.beginPath(); g.moveTo(demi * 0.86, -ht * 0.8); g.bezierCurveTo(demi * 1.75, -ht * 0.8, demi * 1.75, -ht * 0.22, demi * 0.86, -ht * 0.24); g.stroke(); }
    paroi(1.07); g.fillStyle = 'rgba(205,230,240,.3)'; g.fill(); paroi(0.96); g.save(); g.clip();
    // le liquide : à plat dans le monde, donc penché de -angle dans le verre
    if (o.n > 0.002 || o.m > 0.002) {
      g.save(); g.translate(0, -ht * o.n); g.rotate(-a); var G = h * 2, hm = ht * o.m, vague = function (k) { return Math.sin(t * 5 + k * 5) * h * 0.004; }; g.fillStyle = degrade(g, 0, 0, 0, h, c); g.fillRect(-G, 0, G * 2, G);
      for (i = 0; i < 16; i++) { var q = (t * (0.35 + (i % 4) * 0.07) + i * 0.29) % 1; rond(g, Math.sin(i * 7.3) * demi * 0.8, h * (1 - q) * o.n, h * 0.006 * (1 + (i % 3) * 0.5), 'rgba(255,255,255,.5)'); }
      if (hm > 1) { g.fillStyle = '#fff6e0'; g.fillRect(-G, -hm, G * 2, hm + h * 0.006); for (i = -9; i < 10; i++) rond(g, i * demi * 0.17, -hm + vague(i), Math.min(h * 0.03, hm * 0.5 + h * 0.008), '#fffaf0'); for (i = 0; i < 14; i++) rond(g, Math.sin(i * 4.1) * demi, -hm * ((i * 0.37) % 0.9), h * 0.007, 'rgba(214,180,120,.45)'); } g.restore();
    } g.restore();
    if (o.trait) { // le trait à atteindre, et sa marge
      var lt = E.largeur(v, o.trait) * demi, yt = -ht * o.trait; g.setLineDash([h * 0.022, h * 0.014]); g.strokeStyle = '#10231f'; g.lineWidth = h * 0.019; g.beginPath(); g.moveTo(-lt * 1.13, yt); g.lineTo(lt * 1.13, yt); g.stroke(); g.strokeStyle = '#ff5a3d'; g.lineWidth = h * 0.011; g.stroke(); g.setLineDash([]); [-1, 1].forEach(function (k) { g.fillStyle = '#ff5a3d'; g.beginPath(); g.moveTo(k * lt * 1.14, yt); g.lineTo(k * (lt * 1.14 + h * 0.04), yt - h * 0.024); g.lineTo(k * (lt * 1.14 + h * 0.04), yt + h * 0.024); g.fill(); });
    }
    g.strokeStyle = 'rgba(240,250,255,.85)'; g.lineWidth = h * 0.012; g.lineJoin = 'round'; g.beginPath(); for (i = N; i >= 0; i--) g.lineTo(-E.largeur(v, i / N) * demi * 1.03, -ht * i / N); for (i = 0; i <= N; i++) g.lineTo(E.largeur(v, i / N) * demi * 1.03, -ht * i / N); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = h * 0.02; g.beginPath(); for (i = 4; i <= N - 5; i++) g.lineTo(-E.largeur(v, i / N) * demi * 0.8, -ht * i / N); g.stroke(); g.restore();
  }
  function tireuse(g, x, y, h, ouvert) { // le bec est au point (x, y)
    var m = degrade(g, x - h * 0.1, 0, x + h * 0.1, 0, ['#8a5f1c', '#ffe08a', '#c98f2e', '#7a5116']); boite(g, x - h * 0.055, y - h * 0.62, h * 0.11, h * 0.5, h * 0.03, m); boite(g, x - h * 0.028, y - h * 0.14, h * 0.056, h * 0.14, h * 0.012, m); boite(g, x - h * 0.09, y - h * 0.22, h * 0.18, h * 0.07, h * 0.03, m);
    g.save(); g.translate(x, y - h * 0.2); g.rotate(ouvert ? 0.5 : 0); boite(g, -h * 0.03, -h * 0.3, h * 0.06, h * 0.26, h * 0.028, '#10231f'); boite(g, -h * 0.038, -h * 0.34, h * 0.076, h * 0.17, h * 0.034, '#ff6a4d'); g.restore();
  }
  function comptoir(g, y, L, H) { g.fillStyle = degrade(g, 0, y, 0, H, ['#a9682f', '#6d3c17', '#3a1c0a']); g.fillRect(0, y, L, H - y); g.fillStyle = 'rgba(255,226,170,.55)'; g.fillRect(0, y, L, Math.max(2, (H - y) * 0.03)); g.strokeStyle = 'rgba(40,18,6,.35)'; g.lineWidth = 2; for (var i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, y + (H - y) * i / 5); g.bezierCurveTo(L * 0.3, y + (H - y) * (i / 5 + 0.05), L * 0.6, y + (H - y) * (i / 5 - 0.05), L, y + (H - y) * i / 5); g.stroke(); } }
  // L'écran d'un seul verre, sur le téléphone. e : { v, n, m, trait, teinte, angle, ouvert, deborde, monde (l'angle dont le décor tourne pour rester droit), service (0 à 1), note }
  function bar(g, L, H, t, e) {
    var h = Math.min(H * 0.5, L * 1.05), cx = L / 2, cy = H * 0.86, G = Math.hypot(L, H) * 1.15, s = e.service || 0, a = (e.angle || 0) * PI / 180; g.save(); g.translate(cx, cy); g.rotate(-(e.monde || 0) * PI / 180); g.translate(-cx, -cy); g.drawImage(fond('bar', G, G, peindreBar), cx - G, cy - G * 1.45, G * 2, G * 2); g.save(); g.translate(cx - G, 0); comptoir(g, cy + h * 0.05, G * 2, cy + G); g.restore();
    // le verre penche autour de son fond ; le bec suit son bord pour toujours viser l'ouverture
    var ht = h * E.VERRES[e.v].h, bx = cx + Math.sin(a) * ht * 0.93, by = cy - Math.cos(a) * ht * 1.04 - h * 0.05; if (e.ouvert && !s) { var sy = cy - Math.cos(a) * ht * Math.min(0.97, e.n + 0.02), lz = h * 0.02; g.fillStyle = degrade(g, bx, by, bx, sy, ROBE_BIERE[e.teinte]); g.beginPath(); g.moveTo(bx - lz, by); g.lineTo(bx + lz, by); g.lineTo(bx - Math.sin(a) * ht * 0.2 + lz * 0.7, sy); g.lineTo(bx - Math.sin(a) * ht * 0.2 - lz * 0.7, sy); g.fill(); }
    verreDe(g, cx + s * s * L * 1.3, cy, h, t, e); tireuse(g, bx, by, h, e.ouvert && !s); if (e.deborde > 0) { g.globalAlpha = Math.min(1, e.deborde); for (var i = 0; i < 9; i++) { var q = (t * 1.6 + i / 9) % 1, k = a >= 0 ? 1 : -1; rond(g, cx + Math.sin(a) * ht + k * h * (0.24 + 0.03 * Math.sin(i * 3)), cy - Math.cos(a) * ht * 0.95 + q * h * 0.8, h * 0.016 * (1.2 - q * 0.4), '#fff2cf'); } g.globalAlpha = 1; }
    g.restore();
  }
  // La télé : un verre par joueur, alignés sur le comptoir. e : { places:[{ j, angle, n, m, v, trait, teinte, ouvert, note, age }] }
  function zinc(g, L, H, t, e) {
    g.drawImage(fond('barTv', L, H, peindreBar), 0, 0, L, H); var P = e.places, rangs = P.length > 6 ? 2 : 1, par = Math.ceil(P.length / rangs), h = Math.min(H * (rangs > 1 ? 0.27 : 0.46), L / par * 0.98); for (var r = 0; r < rangs; r++) { var y = rangs > 1 ? H * (0.44 + r * 0.48) : H * 0.8; comptoir(g, y + h * 0.04, L, rangs > 1 && !r ? y + h * 0.3 : H); }
    P.forEach(function (o, i) { var r = Math.floor(i / par), n = r ? P.length - par : Math.min(par, P.length), x = L * (0.02 + 0.96 * ((i % par) + 0.5) / n) - h * 0.08, y = (rangs > 1 ? H * (0.44 + r * 0.48) : H * 0.8) - h * (E.VERRES[o.v].pied ? 0.13 : 0.02), a = o.angle * PI / 180, ht = h * E.VERRES[o.v].h, bx = x + Math.sin(a) * ht * 0.93, by = y - Math.cos(a) * ht * 1.04 - h * 0.05;
      if (o.ouvert) { g.fillStyle = ROBE_BIERE[o.teinte][0]; g.fillRect(bx - h * 0.014, by, h * 0.028, Math.max(0, Math.cos(a) * ht * (0.95 - o.n))); } verreDe(g, x, y, h, t + i, o); tireuse(g, bx, by, h * 0.72, o.ouvert); y += h * (E.VERRES[o.v].pied ? 0.13 : 0.02); jeton(g, x - h * 0.26, y + h * 0.15, h * 0.11, o.j); if (o.j.nom) nom(g, o.j.nom, x + h * 0.16, y + h * 0.15, h * 0.085);
      if (o.age < 1.3) { g.globalAlpha = Math.min(1, (1.3 - o.age) * 3); texte(g, '+' + o.note, x, y - h * (1.05 + o.age * 0.12), h * 0.2, o.note >= 26 ? '#7fffc0' : o.note >= 15 ? '#ffe36b' : '#ff8a6b', '#10231f'); g.globalAlpha = 1; } });
  }

  // ---------- Les montgolfières ----------
  function peindreCiel(g, L, H) { g.fillStyle = degrade(g, 0, 0, 0, H, ['#35479b', '#7f63b8', '#f08a8a', '#ffc98a']); g.fillRect(0, 0, L, H); halo(g, L * 0.7, H * 0.78, H * 0.5, ['rgba(255,246,200,.95)', 'rgba(255,214,140,.45)', 'rgba(255,214,140,0)']); rond(g, L * 0.7, H * 0.78, H * 0.075, '#fff6cf'); semis(51, 9, function (a, b, d) { for (var i = 0; i < 5; i++) ovale(g, a * L + i * H * 0.05, b * H * 0.5 + H * 0.05 + Math.sin(i) * H * 0.008, H * (0.04 + d * 0.05), H * 0.012, 'rgba(255,255,255,.2)'); }); }
  function peindreMonts(c, amp, base, arbres) { return function (g, L, H) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); var f = function (x) { var a = x / L * TAU; return H * (base - amp * (0.5 + 0.28 * Math.sin(a * 2 + 1) + 0.16 * Math.sin(a * 5 + base * 9) + 0.08 * Math.sin(a * 9))); }; for (var i = 0; i <= 160; i++) g.lineTo(i / 160 * L, f(i / 160 * L)); g.lineTo(L, H); g.fill(); if (arbres) semis(61, 46, function (a, b, d) { var x = a * L, y = f(x) + H * 0.008, h = H * (0.03 + d * 0.03); g.fillStyle = b < 0.5 ? '#1c3f3a' : '#16332f'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.32, y); g.lineTo(x - h * 0.32, y); g.fill(); }); }; }
  function nuage(g, x, y, l, t, H) { // un orage : sombre, bordé de violet, traversé d'éclairs
    var k = l * H, i; halo(g, x, y, k * 1.7, ['rgba(60,20,90,.5)', 'rgba(60,20,90,0)']); [[-0.62, 0.12, 0.38], [0.62, 0.12, 0.38], [-0.25, -0.12, 0.46], [0.28, -0.16, 0.48], [0, 0.14, 0.5]].forEach(function (o) { ovale(g, x + o[0] * k, y + o[1] * k, k * o[2], k * o[2] * 0.82, '#251d42'); }); [[-0.6, 0.06, 0.29], [0.58, 0.05, 0.29], [-0.24, -0.18, 0.35], [0.26, -0.22, 0.37], [0, 0.06, 0.38]].forEach(function (o) { ovale(g, x + o[0] * k, y + o[1] * k, k * o[2], k * o[2] * 0.76, '#4a3d78'); });
    ovale(g, x - k * 0.22, y - k * 0.34, k * 0.2, k * 0.1, 'rgba(200,180,255,.35)'); if (Math.sin(t * 6 + x * 0.05) > 0.1) eclair(g, x - k * 0.15, y + k * 0.2, x + k * 0.1, y + k * 0.95, t + x, k * 0.075, '#fff27a'); else eclair(g, x + k * 0.35, y + k * 0.15, x + k * 0.3, y + k * 0.75, t, k * 0.05, '#ffd34d');
  }
  function montgolfiere(g, x, y, r, j, t, feu, touche, v) { // (x, y) : le milieu du ballon
    var c = touche ? '#4a4a4a' : j.couleur, R = r * 1.25, i; g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.7 + (j.id || 0)) * 0.04 - (v || 0) * 0.06 + (touche ? Math.sin(t * 40) * 0.1 : 0));
    if (feu > 0.08) { halo(g, 0, R * 0.95, R * (0.5 + feu * 0.6), ['rgba(255,190,70,.8)', 'rgba(255,120,40,0)']); }
    var forme = function (k) { g.beginPath(); g.moveTo(-R * 0.3 * k, R * 0.92); g.bezierCurveTo(-R * 0.55 * k, R * 0.6, -R * k, R * 0.35, -R * k, -R * 0.15); g.bezierCurveTo(-R * k, -R * 0.78, -R * 0.5 * k, -R, 0, -R); g.bezierCurveTo(R * 0.5 * k, -R, R * k, -R * 0.78, R * k, -R * 0.15); g.bezierCurveTo(R * k, R * 0.35, R * 0.55 * k, R * 0.6, R * 0.3 * k, R * 0.92); g.closePath(); };
    forme(1); g.fillStyle = c; g.fill(); forme(0.66); g.fillStyle = '#f6efdc'; g.fill(); forme(0.3); g.fillStyle = nuance(c, -0.12); g.fill(); forme(1); g.lineWidth = R * 0.05; g.strokeStyle = '#10231f'; g.stroke(); ovale(g, -R * 0.5, -R * 0.45, R * 0.16, R * 0.28, 'rgba(255,255,255,.4)', 0.5);
    rond(g, 0, -R * 0.12, R * 0.47, '#10231f'); rond(g, 0, -R * 0.12, R * 0.42, '#f6efdc'); emoji(g, j.emoji, 0, -R * 0.12, R * 0.58); g.strokeStyle = '#10231f'; g.lineWidth = R * 0.035; [-1, 1].forEach(function (k) { g.beginPath(); g.moveTo(k * R * 0.28, R * 0.92); g.lineTo(k * R * 0.2, R * 1.32); g.stroke(); });
    if (feu > 0.08) for (i = 0; i < 2; i++) { var h1 = R * (0.25 + feu * 0.5) * (1 + Math.sin(t * 40 + i) * 0.14) * (i ? 0.6 : 1); g.fillStyle = i ? '#fff3b0' : '#ff8a2a'; g.beginPath(); g.moveTo(-R * 0.11, R * 1.24); g.quadraticCurveTo(-R * 0.13, R * 1.24 - h1 * 0.6, 0, R * 1.24 - h1); g.quadraticCurveTo(R * 0.13, R * 1.24 - h1 * 0.6, R * 0.11, R * 1.24); g.fill(); }
    boite(g, -R * 0.25, R * 1.3, R * 0.5, R * 0.34, R * 0.08, '#5b3516'); boite(g, -R * 0.29, R * 1.27, R * 0.58, R * 0.1, R * 0.04, '#a8713a'); g.restore();
  }
  // e : { objets, defile, temps, pris (pour un seul joueur), ballons:[{ j, y, v, feu, touche }], moi, noms }
  function ciels(g, L, H, t, e) {
    // L'action tient dans une bande de proportions 16/9 : sur un téléphone en hauteur, on voit un peu moins loin devant.
    var X = 1.7778 * H, dec = e.temps * e.defile, ox = L < X * 0.8 ? L * 0.24 - E.CIEL.x * X : 0, defiler = function (cle, k, f, y, h) { var c = fond(cle, X, H, f), d = ((dec * k * X) % X + X) % X; for (var x = -d; x < L; x += X) g.drawImage(c, Math.round(x), y || 0, Math.ceil(X) + 1, h || H); };
    g.drawImage(fond('ciel', L, H, peindreCiel), 0, 0, L, H); defiler('monts1', 0.12, peindreMonts('#8d6aa8', 0.34, 0.98)); defiler('monts2', 0.28, peindreMonts('#5b5a93', 0.22, 1)); defiler('monts3', 0.6, peindreMonts('#265048', 0.1, 1, true));
    e.objets.forEach(function (o, i) {
      var x = (o.x - dec) * X + ox; if (x < -H * 0.2 || x > L + H * 0.2) return; var y = (1 - o.y) * H; if (o.quoi === 'nuage') return nuage(g, x, y + Math.sin(t * 2 + i) * H * 0.003, o.l * 1.05, t, H); if (e.pris && e.pris[i]) return; if (o.quoi === 'piece') piece(g, x, y, H * 0.03, t + i * 0.3); else rubis(g, x, y + Math.sin(t * 3) * H * 0.004, H * 0.036, t);
    });
    var bx = E.CIEL.x * X + ox, n = e.ballons.length; e.ballons.slice().sort(function (a, b) { return (a.j.id === e.moi ? 1 : 0) - (b.j.id === e.moi ? 1 : 0); }).forEach(function (b, i) { var fan = n > 1 ? ((e.ballons.indexOf(b) / (n - 1)) - 0.5) * Math.min(0.075, n * 0.016) * H : 0; if (n > 5) g.globalAlpha = 0.93; montgolfiere(g, bx + fan, (1 - b.y) * H, H * E.CIEL.rayon * 0.92, b.j, t, b.feu, b.touche, b.v); g.globalAlpha = 1; });
  }
  function bruleur(g, L, H, t, feu, j, micro) { // la manette du mode social : un brûleur qui répond au souffle
    g.fillStyle = degrade(g, 0, 0, 0, H, ['#241d42', '#3d2a55', '#5b3516']); g.fillRect(0, 0, L, H); var x = L / 2, y = H * 0.7, k = Math.min(L, H), h = k * (0.12 + feu * 0.62), i; halo(g, x, y - h * 0.4, k * (0.3 + feu * 0.4), ['rgba(255,190,80,' + (0.35 + feu * 0.5).toFixed(2) + ')', 'rgba(255,110,40,0)']);
    [['#ff6a2a', 1, 0.17], ['#ffb03a', 0.76, 0.12], ['#fff3b0', 0.48, 0.07]].forEach(function (c, q) { var hh = h * c[1] * (1 + Math.sin(t * 31 + q * 2) * 0.07), l = k * c[2] * (0.75 + feu * 0.4); g.fillStyle = c[0]; g.beginPath(); g.moveTo(x - l, y); g.bezierCurveTo(x - l * 1.3, y - hh * 0.5, x - l * 0.2 + Math.sin(t * 13) * l * 0.3, y - hh * 0.7, x, y - hh); g.bezierCurveTo(x + l * 0.2, y - hh * 0.7, x + l * 1.3, y - hh * 0.5, x + l, y); g.fill(); });
    boite(g, x - k * 0.22, y - k * 0.02, k * 0.44, k * 0.09, k * 0.03, '#c98f2e'); boite(g, x - k * 0.13, y + k * 0.07, k * 0.26, k * 0.17, k * 0.03, '#7a5116'); jeton(g, x, y + k * 0.16, k * 0.09, j); texte(g, micro ? 'Souffle pour monter' : 'Garde le doigt posé', x, H * 0.09, k * 0.07, '#f6efdc');
  }

  // ---------- Le bonneteau ----------
  function peindreCabaret(g, L, H) {
    g.fillStyle = '#5a0d1c'; g.fillRect(0, 0, L, H); var n = Math.round(L / H * 9), i, l = L / n; for (i = 0; i < n; i++) { g.fillStyle = degrade(g, i * l, 0, (i + 1) * l, 0, ['#4a0815', '#b01f38', '#7d1226', '#4a0815']); g.fillRect(i * l, 0, l + 1, H * 0.74); }
    g.fillStyle = degrade(g, 0, 0, 0, H * 0.74, ['rgba(0,0,0,.45)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.35)']); g.fillRect(0, 0, L, H * 0.74); for (i = 0; i < Math.ceil(L / H * 3); i++) { var x = i * H * 0.36; g.fillStyle = '#7d1226'; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + H * 0.18, H * 0.2, x + H * 0.36, 0); g.fill(); g.strokeStyle = '#ffc94a'; g.lineWidth = H * 0.008; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + H * 0.18, H * 0.2, x + H * 0.36, 0); g.stroke(); }
    g.fillStyle = 'rgba(255,240,190,.13)'; g.beginPath(); g.moveTo(L * 0.42, 0); g.lineTo(L * 0.58, 0); g.lineTo(L * 0.98, H * 0.86); g.lineTo(L * 0.02, H * 0.86); g.fill(); ovale(g, L / 2, H * 0.98, L * 0.62, H * 0.3, '#0c3b2e'); ovale(g, L / 2, H * 0.965, L * 0.6, H * 0.285, '#1b7a5c'); halo(g, L / 2, H * 0.84, L * 0.42, ['rgba(255,246,200,.35)', 'rgba(255,246,200,0)']); g.strokeStyle = '#ffc94a'; g.lineWidth = H * 0.007; g.beginPath(); g.ellipse(L / 2, H * 0.97, L * 0.565, H * 0.258, 0, PI, TAU); g.stroke();
  }
  function gobelet(g, x, y, h, leve, c) { // y : le bas du gobelet
    ovale(g, x, y, h * 0.4, h * 0.1, 'rgba(0,20,10,' + (0.4 - leve * 0.32).toFixed(2) + ')'); y -= leve * h * 0.85; var a = h * 0.29, b = h * 0.4; g.fillStyle = degrade(g, x - b, 0, x + b, 0, c || ['#7a4a08', '#ffd76a', '#fff5c4', '#e8a828', '#7a4a08']); g.beginPath(); g.moveTo(x - a, y - h); g.lineTo(x + a, y - h); g.lineTo(x + b, y); g.quadraticCurveTo(x, y + h * 0.16, x - b, y); g.closePath(); g.fill(); ovale(g, x, y - h, a, h * 0.07, '#fff0b8'); ovale(g, x, y - h, a * 0.86, h * 0.052, '#ffd978'); ovale(g, x - a * 0.3, y - h * 1.01, a * 0.3, h * 0.018, '#fffbe8');
    g.strokeStyle = 'rgba(120,20,40,.9)'; g.lineWidth = h * 0.09; [0.3, 0.72].forEach(function (k) { var d = a + (b - a) * k; g.beginPath(); g.moveTo(x - d, y - h * (1 - k)); g.quadraticCurveTo(x, y - h * (1 - k) + h * 0.13, x + d, y - h * (1 - k)); g.stroke(); });
  }
  function gant(g, x, y, r, sens) { g.save(); g.translate(x, y); g.scale(sens, 1); boite(g, -r * 0.5, -r * 2.4, r, r * 1.5, r * 0.2, '#15131f'); boite(g, -r * 0.62, -r * 1.12, r * 1.24, r * 0.34, r * 0.1, '#f6efdc'); [[-0.52, 0.42], [-0.18, 0.56], [0.18, 0.54], [0.5, 0.36]].forEach(function (k) { boite(g, k[0] * r - r * 0.17, -r * 0.2, r * 0.34, r * (0.6 + k[1] * 0.5), r * 0.17, '#fff'); }); ovale(g, 0, -r * 0.3, r * 0.72, r * 0.58, '#fff'); ovale(g, r * 0.68, -r * 0.14, r * 0.17, r * 0.4, '#fff', -0.7); g.restore(); }
  // e : { G, s (le temps du tour), montre (le numéro du gobelet à soulever à la fin, ou null), choisi, lettres }
  function cabaret(g, L, H, t, e) {
    g.drawImage(fond('cabaret', L, H, peindreCabaret), 0, 0, L, H); var G = e.G, s = e.s, pos = E.gobeletsA(G, s), h = Math.min(H * 0.3, L / G.n * 0.98), pas = Math.min(L * 0.94 / G.n, h * 1.5), x0 = L / 2 - (G.n - 1) / 2 * pas, y0 = H * 0.82, i;
    var leve = s < 1.7 ? Math.max(0, Math.min(1, s * 3, (1.7 - s) * 3)) : 0, liste = pos.map(function (p, k) { return { k: k, x: x0 + p.x * pas, y: y0 + p.z * h * 0.42, z: p.z }; }), fin = s >= G.fin; liste.sort(function (a, b) { return a.z - b.z; });
    var actif = null; for (i = 0; i < G.tours.length; i++) if (s >= G.tours[i].t && s < G.tours[i].t + G.tours[i].d) actif = G.tours[i];
    liste.forEach(function (o) { var perle = o.k === G.ou, l = perle ? leve : 0, vu = fin && e.montre !== null && e.montre !== undefined && Math.round((o.x - x0) / pas) === e.montre; if (vu) l = 1; if (perle && l > 0.02) { halo(g, o.x, o.y - h * 0.12, h * 0.6, ['rgba(255,255,255,.8)', 'rgba(255,255,255,0)']); rond(g, o.x, o.y - h * 0.13, h * 0.14, '#cfd8e6'); rond(g, o.x - h * 0.02, o.y - h * 0.15, h * 0.12, '#fbfdff'); rond(g, o.x - h * 0.05, o.y - h * 0.19, h * 0.035, '#fff'); } gobelet(g, o.x, o.y, h * (1 + o.z * 0.07), l); if (Math.abs(o.z) > 0.01) gant(g, o.x, o.y - h * 1.02, h * 0.27, o.z > 0 ? 1 : -1); });
    var fait = G.tours.filter(function (o) { return s >= o.t; }).pop(); // entre deux échanges, les mains restent où elles sont : elles clignotaient
    if (!actif && s >= 1.9 && !fin) (fait ? [fait.a, fait.b].sort() : [0, G.n - 1]).forEach(function (k, q) { gant(g, x0 + k * pas, y0 - h * (fait ? 1.02 : 1.3), h * 0.27, q ? 1 : -1); });
    if (fin) for (i = 0; i < G.n; i++) { var x = x0 + i * pas, y = y0 + h * 0.38, moi = e.choisi === i; if (e.lettres) { rond(g, x, y, h * 0.19, '#10231f'); rond(g, x, y, h * 0.165, moi ? '#7fd8b4' : '#ffc94a'); texte(g, 'ABCDE'.charAt(i), x, y + h * 0.01, h * 0.22, '#10231f'); } else if (moi) { g.strokeStyle = '#7fffc0'; g.lineWidth = h * 0.05; boite(g, x - h * 0.5, y0 - h * 1.12, h, h * 1.28, h * 0.12); g.stroke(); } }
    return { x0: x0, pas: pas };
  }

  return { ile: ile, radar: radar, peche: peche, moulinet: moulinet, bar: bar, zinc: zinc, ciels: ciels, bruleur: bruleur, cabaret: cabaret, texte: texte, nom: nom, jeton: jeton, boite: boite, rond: rond, piece: piece, coffre: coffre, croix: croix, eclair: eclair, etoile: etoile, EAU: EAU, fond: fond, ovale: ovale, degrade: degrade, halo: halo, emoji: emoji, nuance: nuance, semis: semis };
})();
