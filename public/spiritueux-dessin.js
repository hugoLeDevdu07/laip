// Spiritueux, côté dessin : la table, le verre, les bougies, le film de la séance et l'image d'entrée.
var SpiritueuxDessin = (function () {
  var OS = '#f6efdc', SPECTRE = '#8ff5d2', CUIVRE = '#e0a44a', GLACE = '#a8dcff', CORAIL = '#ff6a4d', ENCRE = '#170d24', PI2 = Math.PI * 2;
  var calme = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function siege(i, n) { var a = i / n * PI2 - Math.PI / 2; return [Math.cos(a), Math.sin(a)]; }
  function rond(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, PI2); }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }

  // Le bois, les cercles gravés et l'alphabet : dessinés une fois, puis recopiés.
  function plateau(t, R) {
    var c = document.createElement('canvas'), g = c.getContext('2d'), m = t / 2, i, a, b; c.width = c.height = t; if (!t) return c;
    b = g.createRadialGradient(m, m, R * 0.1, m, m, R * 0.98); b.addColorStop(0, '#6b3a3a'); b.addColorStop(0.55, '#4a2533'); b.addColorStop(1, '#2a1424'); rond(g, m, m, R * 0.98); g.fillStyle = b; g.fill();
    g.save(); rond(g, m, m, R * 0.98); g.clip(); g.globalAlpha = 0.16; g.strokeStyle = '#12060f'; g.lineWidth = Math.max(1, R * 0.008);
    for (i = 0; i < 46; i++) { var y = m - R + i * R / 22; g.beginPath(); g.moveTo(m - R, y); g.bezierCurveTo(m - R * 0.3, y + Math.sin(i * 1.7) * R * 0.05, m + R * 0.3, y - Math.cos(i * 2.3) * R * 0.05, m + R, y + Math.sin(i) * R * 0.02); g.stroke(); } g.restore();
    g.lineWidth = R * 0.035; g.strokeStyle = CUIVRE; rond(g, m, m, R * 0.98); g.stroke(); g.lineWidth = Math.max(1, R * 0.008); g.strokeStyle = rgba(CUIVRE, 0.55); rond(g, m, m, R * 0.66); g.stroke(); rond(g, m, m, R * 0.5); g.stroke();
    g.fillStyle = rgba(CUIVRE, 0.75); g.font = '800 ' + Math.round(R * 0.085) + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (i = 0; i < 26; i++) { a = i / 26 * PI2 - Math.PI / 2; g.save(); g.translate(m + Math.cos(a) * R * 0.58, m + Math.sin(a) * R * 0.58); g.rotate(a + Math.PI / 2); g.fillText(String.fromCharCode(65 + i), 0, 0); g.restore(); }
    // une étoile à sept branches, au centre
    g.beginPath(); for (i = 0; i <= 7; i++) { a = i * 3 / 7 * PI2 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * R * 0.44, m + Math.sin(a) * R * 0.44); } g.strokeStyle = rgba(CUIVRE, 0.4); g.stroke(); return c;
  }
  function flamme(g, x, y, k, force, t, gel) { // k : taille de la bougie ; force : de 0 (éteinte) à 1
    var hc = k * (0.35 + 0.65 * force); g.fillStyle = gel ? GLACE : '#efe3c8'; g.beginPath(); g.rect(x - k * 0.2, y - hc, k * 0.4, hc); g.fill(); g.fillStyle = 'rgba(23,13,36,.25)'; g.fillRect(x + k * 0.06, y - hc, k * 0.14, hc);
    if (gel || force < 0.03) return; var f = k * (0.3 + 0.55 * force), v = calme ? 0 : Math.sin(t / 90 + x) * k * 0.05; g.globalAlpha = 0.3; g.fillStyle = '#ffb84a'; rond(g, x, y - hc - f * 0.45, f * 0.95); g.fill(); g.globalAlpha = 1;
    [[1, '#ff9d3c'], [0.55, '#fff0b0']].forEach(function (q) { var F = f * q[0]; g.fillStyle = q[1]; g.beginPath(); g.moveTo(x + v, y - hc - F * 1.25); g.quadraticCurveTo(x + F * 0.55, y - hc - F * 0.35, x, y - hc); g.quadraticCurveTo(x - F * 0.55, y - hc - F * 0.35, x + v, y - hc - F * 1.25); g.fill(); });
  }
  function verre(g, x, y, k, t, vx, vy) { // le verre retourné, avec quelqu'un dedans
    var p = Math.max(-0.28, Math.min(0.28, vx * 0.6)); g.save(); g.translate(x, y); g.fillStyle = 'rgba(8,3,14,.5)'; g.beginPath(); g.ellipse(k * 0.08, k * 0.42, k * 0.72, k * 0.3, 0, 0, PI2); g.fill();
    var l = g.createRadialGradient(0, -k * 0.2, 0, 0, -k * 0.2, k * 1.9); l.addColorStop(0, rgba(SPECTRE, 0.5)); l.addColorStop(1, rgba(SPECTRE, 0)); g.fillStyle = l; rond(g, 0, -k * 0.2, k * 1.9); g.fill(); g.rotate(p);
    g.beginPath(); g.moveTo(-k * 0.62, k * 0.32); g.lineTo(-k * 0.42, -k * 0.86); g.quadraticCurveTo(0, -k * 1.02, k * 0.42, -k * 0.86); g.lineTo(k * 0.62, k * 0.32); g.quadraticCurveTo(0, k * 0.62, -k * 0.62, k * 0.32); g.closePath(); g.fillStyle = 'rgba(190,255,232,.3)'; g.fill();
    var w = calme ? 0 : Math.sin(t / 260) * k * 0.05; g.fillStyle = OS; g.beginPath(); g.moveTo(-k * 0.34, k * 0.36); g.quadraticCurveTo(-k * 0.4, -k * 0.62 + w, 0, -k * 0.64 + w); g.quadraticCurveTo(k * 0.4, -k * 0.62 + w, k * 0.34, k * 0.36); g.quadraticCurveTo(k * 0.2, k * 0.2, k * 0.11, k * 0.36); g.quadraticCurveTo(0, k * 0.2, -k * 0.11, k * 0.36); g.quadraticCurveTo(-k * 0.2, k * 0.2, -k * 0.34, k * 0.36); g.fill();
    var ox = Math.max(-0.08, Math.min(0.08, vx * 0.3)) * k, oy = Math.max(-0.08, Math.min(0.08, vy * 0.3)) * k; g.fillStyle = ENCRE; [-0.13, 0.13].forEach(function (d) { g.beginPath(); g.ellipse(d * k + ox, -k * 0.3 + w + oy, k * 0.065, k * 0.1, 0, 0, PI2); g.fill(); }); g.beginPath(); g.ellipse(ox, -k * 0.08 + w + oy, k * 0.07, k * 0.09, 0, 0, PI2); g.fill();
    g.strokeStyle = 'rgba(235,255,248,.95)'; g.lineWidth = Math.max(1.5, k * 0.06); g.lineJoin = 'round'; g.beginPath(); g.moveTo(-k * 0.62, k * 0.32); g.lineTo(-k * 0.42, -k * 0.86); g.quadraticCurveTo(0, -k * 1.02, k * 0.42, -k * 0.86); g.lineTo(k * 0.62, k * 0.32); g.quadraticCurveTo(0, k * 0.62, -k * 0.62, k * 0.32); g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(-k * 0.4, -k * 0.55); g.lineTo(-k * 0.5, k * 0.05); g.stroke(); g.restore();
  }
  function fleche(g, x, y, dx, dy, c, l) { var d = Math.sqrt(dx * dx + dy * dy); if (d < 2) return; var ux = dx / d, uy = dy / d, t = l * 2.1, bx = x + dx - ux * t * 0.8, by = y + dy - uy * t * 0.8; g.strokeStyle = g.fillStyle = c; g.lineWidth = l; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke(); g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(bx - uy * t * 0.6, by + ux * t * 0.6); g.lineTo(bx + uy * t * 0.6, by - ux * t * 0.6); g.fill(); }

  // Une table vivante. options : tele (noms affichés). La scène suit les images envoyées par le PC, ou rejoue le film (`rejouer`).
  function Scene(options) {
    var toile = h('canvas.sp-toile'), g = toile.getContext('2d'), t = 0, larg = 0, haut = 0, R = 0, fond = null, sieges = [], im = null, x = 0, y = 0, vx = 0, vy = 0, vu = 0, traine = [], proie = null, moi = null, tir = [0, 0], film = null, mort = false, avant = 0, gele = false, choisi = null, boucle = 0, noir = 0;
    var sprites = {}; function emoji(e, px, py, taille, alpha) { var s = Math.max(8, Math.round(taille)), c = sprites[e + s]; if (!c) { c = sprites[e + s] = document.createElement('canvas'); c.width = c.height = Math.ceil(s * 1.4); var q = c.getContext('2d'); q.font = s + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = OS; q.fillText(e, c.width / 2, c.height / 2 + s * 0.05); } g.globalAlpha = alpha === undefined ? 1 : alpha; g.drawImage(c, px - c.width / 2, py - c.height / 2); g.globalAlpha = 1; }
    function mesurer() {
      var r = toile.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), l = Math.round(r.width * d), H = Math.round(r.height * d); if (!l || !H || (l === larg && H === haut)) return; larg = toile.width = l; haut = toile.height = H; t = Math.min(l, H);
      R = t * (options.tele ? 0.338 : options.film ? 0.33 : 0.385); fond = plateau(Math.ceil(R * 2.05), R); sprites = {};
    }
    function px(p) { return larg / 2 + p * R; } function py(p) { return haut / 2 + p * R + (options.tele ? 0 : t * 0.012); }
    function cadre(ici) {
      if (mort) return; boucle = requestAnimationFrame(cadre); mesurer(); if (!larg) return; var dt = Math.min(0.05, (ici - avant) / 1000 || 0.016); avant = ici; g.clearRect(0, 0, larg, haut); if (!fond) return;
      if (film) jouer(ici); else if (im && im.x !== null && !gele) { var f = 1 - Math.exp(-dt * 13), ax = x, ay = y; if (!vu) { x = im.x; y = im.y; } else { x += (im.x - x) * f; y += (im.y - y) * f; } vx += ((x - ax) / dt - vx) * 0.2; vy += ((y - ay) / dt - vy) * 0.2; vu = ici; }
      var cache = !film && im && im.x === null; noir += ((cache ? 1 : 0) - noir) * (cache ? 0.12 : 0.5); g.drawImage(fond, larg / 2 - fond.width / 2, py(0) - fond.height / 2);
      if (film) liens(); // le film montre qui visait qui
      if (!cache && (im || film)) { traine.push([x, y]); if (traine.length > (film ? 400 : 60)) traine.shift(); g.lineCap = 'round'; for (var i = 1; i < traine.length; i++) { g.strokeStyle = rgba(SPECTRE, (film ? 0.3 : 0.45) * i / traine.length); g.lineWidth = R * 0.09 * (0.3 + 0.7 * i / traine.length); g.beginPath(); g.moveTo(px(traine[i - 1][0]), py(traine[i - 1][1])); g.lineTo(px(traine[i][0]), py(traine[i][1])); g.stroke(); } }
      if (noir > 0.02) { g.fillStyle = 'rgba(10,5,18,' + 0.72 * noir + ')'; rond(g, larg / 2, py(0), R); g.fill(); }
      sieges.forEach(function (s, i) { poser(s, i, ici); });
      if (film && film.forces) film.forces.forEach(function (u, i) { if (sieges[i]) fleche(g, px(x), py(y), u[0] / 9 * R * 0.5, u[1] / 9 * R * 0.5, sieges[i].couleur, R * 0.03); });
      if (!film && im && im.n && !cache) { var n = Math.sqrt(im.n[0] * im.n[0] + im.n[1] * im.n[1]), e = Math.min(0.34, n * 0.2) / (n || 1); fleche(g, px(x), py(y), im.n[0] * e * R, im.n[1] * e * R, rgba(SPECTRE, 0.8), R * 0.035); }
      if ((im || film) && !cache) verre(g, px(x), py(y), R * 0.17, ici, vx, vy);
      if (!film && moi && (tir[0] || tir[1])) { var m = Math.sqrt(tir[0] * tir[0] + tir[1] * tir[1]); g.globalAlpha = 0.95; fleche(g, larg / 2, haut - R * 0.13, tir[0] * R * 0.26, tir[1] * R * 0.12, m > 0.75 ? CORAIL : CUIVRE, R * 0.035); g.globalAlpha = 1; }
    }
    function poser(s, i, ici) {
      var p = siege(i, sieges.length), X = px(p[0] * 1.02), Y = py(p[1] * 1.02), r = R * Math.min(0.17, 0.95 / sieges.length + 0.045), froid = im && !film && im.gel.indexOf(s.id) >= 0, j = im && !film ? im.g[i] || 0 : 0, vise = proie === s.id && !film, elu = choisi === s.id;
      if (vise) { g.strokeStyle = CUIVRE; g.lineWidth = R * 0.022; g.setLineDash([R * 0.05, R * 0.035]); g.lineDashOffset = calme ? 0 : -ici / 60; rond(g, X, Y, r * 1.42); g.stroke(); g.setLineDash([]); }
      if (elu) { g.fillStyle = rgba(CORAIL, 0.45); rond(g, X, Y, r * (1.5 + (calme ? 0 : Math.sin(ici / 140) * 0.12))); g.fill(); }
      rond(g, X, Y, r); g.fillStyle = froid ? '#31587a' : ENCRE; g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = froid ? GLACE : s.couleur; g.stroke(); emoji(s.emoji, X, Y, r * 1.15, s.absent ? 0.4 : 1);
      if (j > 0) { g.lineWidth = r * 0.26; g.strokeStyle = CORAIL; g.lineCap = 'butt'; g.beginPath(); g.arc(X, Y, r * 1.2, -Math.PI / 2, -Math.PI / 2 + PI2 * Math.min(1, j)); g.stroke(); }
      if (im && !film) flamme(g, X + r * 1.18, Y + r * 0.8, r * 0.8, im.b[i], ici, froid); if (froid) emoji('❄️', X - r * 0.8, Y - r * 0.8, r * 0.9);
      if (options.tele || film) { var tx = Math.round(r * (options.tele ? 0.62 : 0.66)); g.font = '800 ' + tx + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; var nom = s.nom.length > 11 ? s.nom.slice(0, 10) + '…' : s.nom, w = g.measureText(nom).width + tx * 0.8, by = Y + (p[1] > 0.3 ? r * 1.62 : -r * 1.62); g.fillStyle = froid ? GLACE : s.couleur; g.beginPath(); if (g.roundRect) g.roundRect(X - w / 2, by - tx * 0.65, w, tx * 1.3, tx * 0.65); else g.rect(X - w / 2, by - tx * 0.65, w, tx * 1.3); g.fill(); g.fillStyle = ENCRE; g.fillText(nom, X, by + tx * 0.05); }
    }
    // Une fois le film joué : de chacun vers sa proie, plein si la proie l'a démasqué.
    function liens() {
      if (!film.fin) return; var B = film.B, n = sieges.length; sieges.forEach(function (s, i) { var l = B.lignes[s.id], k = -1; sieges.forEach(function (o, q) { if (l && o.id === l.proie) k = q; }); if (k < 0) return; var a = siege(i, n), b = siege(k, n), e = 0.8; fleche(g, px(a[0] * e), py(a[1] * e), (b[0] * 0.76 - a[0] * e) * R, (b[1] * 0.76 - a[1] * e) * R, rgba(s.couleur, l.demasque ? 1 : 0.45), R * (l.demasque ? 0.035 : 0.02)); });
    }
    function jouer(ici) {
      var T = film.B.trace, d = Math.min(1, (ici - film.debut) / film.duree), q = d * (T.length - 1), i = Math.floor(q), r = q - i, a = T[i], b = T[Math.min(T.length - 1, i + 1)]; if (!a) return; var ax = x, ay = y; x = (a[0] + (b[0] - a[0]) * r) / 100; y = (a[1] + (b[1] - a[1]) * r) / 100; vx += ((x - ax) * 14 - vx) * 0.2; vy += ((y - ay) * 14 - vy) * 0.2; film.forces = d < 1 ? a[2] : null;
      if (d >= 1 && !film.fin) { film.fin = ici; choisi = film.B.designe; if (film.apres) film.apres(); }
    }
    boucle = requestAnimationFrame(cadre);
    return { el: toile, fin: function () { mort = true; cancelAnimationFrame(boucle); },
      asseoir: function (l) { sieges = l; }, image: function (m) { im = m; }, viser: function (id) { proie = id; moi = true; }, tirer: function (u) { tir = u; }, geler: function (o) { gele = !!o; }, designer: function (id) { choisi = id; },
      raz: function () { im = null; film = null; traine = []; vu = 0; x = y = vx = vy = 0; choisi = null; tir = [0, 0]; }, vitesse: function () { return im && im.x !== null && !gele ? Math.sqrt(vx * vx + vy * vy) : 0; },
      rejouer: function (B, apres) { im = null; traine = []; choisi = null; film = { B: B, debut: performance.now() + 500, duree: calme ? 1 : Math.max(3000, Math.min(6500, B.trace.length * 38)), apres: apres }; film.debut = performance.now(); sieges = B.sieges; } };
  }

  function affiche() {
    var s = '<defs><radialGradient id="spi-f" cx=".5" cy=".62" r=".75"><stop offset="0" stop-color="#4b2a66"/><stop offset=".55" stop-color="#26143d"/><stop offset="1" stop-color="#0f0819"/></radialGradient><radialGradient id="spi-t" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#9a5a45"/><stop offset=".6" stop-color="#5a2b38"/><stop offset="1" stop-color="#2d1526"/></radialGradient><radialGradient id="spi-l" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#8ff5d2" stop-opacity=".75"/><stop offset="1" stop-color="#8ff5d2" stop-opacity="0"/></radialGradient><radialGradient id="spi-b" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffc36a" stop-opacity=".7"/><stop offset="1" stop-color="#ffc36a" stop-opacity="0"/></radialGradient></defs><rect width="320" height="150" fill="url(#spi-f)"/>', i;
    // les rideaux, puis les silhouettes penchées dans l'ombre
    for (i = 0; i < 7; i++) { s += '<path d="M' + i * 11 + ' 0 Q' + (i * 11 + 9) + ' 60 ' + (i * 11 - 9 + i) + ' 150 H' + (i * 11 + 2) + ' Q' + (i * 11 + 17) + ' 60 ' + (i * 11 + 9) + ' 0Z" fill="' + (i % 2 ? '#5d1733' : '#7a2140') + '" opacity="' + (0.85 - i * 0.1) + '"/><path d="M' + (320 - i * 11) + ' 0 Q' + (311 - i * 11) + ' 60 ' + (329 - i * 12) + ' 150 H' + (318 - i * 11) + ' Q' + (303 - i * 11) + ' 60 ' + (311 - i * 11) + ' 0Z" fill="' + (i % 2 ? '#5d1733' : '#7a2140') + '" opacity="' + (0.85 - i * 0.1) + '"/>'; }
    [[74, 60, 1.05, '#ffc94a'], [118, 45, 0.9, '#8ec5ff'], [202, 45, 0.9, '#d9a6ff'], [246, 60, 1.05, '#7fd8b4']].forEach(function (p) { s += '<g transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + p[2] + ')"><path d="M-27 48 Q-26 10 0 10 Q26 10 27 48Z" fill="#1b0e2b"/><circle cy="-4" r="14.5" fill="#1b0e2b"/><path d="M-12 -12 A14.5 14.5 0 0 1 12 -12" fill="none" stroke="' + p[3] + '" stroke-width="2" opacity=".9"/><circle cx="-5" cy="-3" r="2.1" fill="#8ff5d2"/><circle cx="5" cy="-3" r="2.1" fill="#8ff5d2"/></g>'; });
    s += '<ellipse cx="160" cy="116" rx="136" ry="46" fill="#0d0616"/><ellipse cx="160" cy="110" rx="134" ry="44" fill="url(#spi-t)" stroke="#e0a44a" stroke-width="3.5"/><ellipse cx="160" cy="110" rx="98" ry="31" fill="none" stroke="#e0a44a" stroke-width="1.2" opacity=".6"/><ellipse cx="160" cy="110" rx="72" ry="22" fill="none" stroke="#e0a44a" stroke-width="1.2" opacity=".6"/>';
    for (i = 0; i < 22; i++) { var a = i / 22 * 6.283, X = 160 + Math.cos(a) * 85, Y = 110 + Math.sin(a) * 26.5; s += '<path d="M' + (X - 2).toFixed(1) + ' ' + (Y + 2).toFixed(1) + (i % 3 === 0 ? 'l2 -4 l2 4' : i % 3 === 1 ? 'v-4 h4 v4' : 'l4 -4 m-4 0 l4 4') + '" fill="none" stroke="#e0a44a" stroke-width="1.2" opacity=".85"/>'; }
    // la traînée, le verre et son locataire
    s += '<path d="M78 124 Q118 142 150 118 T166 106" fill="none" stroke="#8ff5d2" stroke-width="7" stroke-linecap="round" opacity=".28"/><circle cx="163" cy="74" r="66" fill="url(#spi-l)"/><ellipse cx="166" cy="108" rx="27" ry="9" fill="#0d0616" opacity=".6"/><g transform="rotate(5 163 80)"><path d="M137 103 L146 42 Q163 35 180 42 L189 103 Q163 116 137 103Z" fill="#c9ffee" opacity=".28"/><path d="M148 104 Q143 54 163 53 Q183 54 178 104 Q172 96 168 104 Q163 96 158 104 Q154 96 148 104Z" fill="#f6efdc"/><ellipse cx="157" cy="70" rx="3" ry="4.6" fill="#170d24"/><ellipse cx="169" cy="70" rx="3" ry="4.6" fill="#170d24"/><ellipse cx="163" cy="82" rx="3.6" ry="4.6" fill="#170d24"/><path d="M137 103 L146 42 Q163 35 180 42 L189 103 Q163 116 137 103Z" fill="none" stroke="#ebfff8" stroke-width="2.6" stroke-linejoin="round"/><path d="M151 52 L145 88" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></g>';
    // quatre bras, quatre doigts sur le verre
    [[-8, 122, 132, 101, '#ffc94a', '#ffd9b8'], [328, 122, 196, 101, '#7fd8b4', '#8d5a3c'], [62, 166, 141, 114, '#ff6a4d', '#c98a5e'], [262, 166, 187, 113, '#8ec5ff', '#ffcfa8']].forEach(function (d) {
      var dx = d[2] - d[0], dy = d[3] - d[1], q = function (u) { return (d[0] + dx * u).toFixed(1) + ' ' + (d[1] + dy * u).toFixed(1); };
      s += '<path d="M' + q(0) + ' L' + q(0.5) + '" stroke="#170d24" stroke-width="23" stroke-linecap="round"/><path d="M' + q(0) + ' L' + q(0.5) + '" stroke="' + d[4] + '" stroke-width="19" stroke-linecap="round"/><path d="M' + q(0.58) + ' L' + q(0.74) + '" stroke="' + d[5] + '" stroke-width="15" stroke-linecap="round"/><path d="M' + q(0.7) + ' L' + q(1) + '" stroke="' + d[5] + '" stroke-width="7.5" stroke-linecap="round"/><path d="M' + q(0.96) + ' L' + q(1) + '" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>';
    });
    [[48, 100, 22], [274, 100, 18], [104, 92, 13], [222, 92, 15]].forEach(function (b) { s += '<circle cx="' + b[0] + '" cy="' + (b[1] - b[2] - 5) + '" r="' + b[2] * 1.1 + '" fill="url(#spi-b)"/><rect x="' + (b[0] - 4) + '" y="' + (b[1] - b[2]) + '" width="8" height="' + b[2] + '" rx="1.5" fill="#efe3c8"/><path d="M' + b[0] + ' ' + (b[1] - b[2] - 12) + ' q5 7 0 12 q-5 -5 0 -12Z" fill="#ff9d3c"/><path d="M' + b[0] + ' ' + (b[1] - b[2] - 7) + ' q2.5 4 0 7 q-2.5 -3 0 -7Z" fill="#fff0b0"/>'; });
    return '<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Spiritueux">' + s + '</svg>';
  }
  return { Scene: Scene, affiche: affiche };
})();
