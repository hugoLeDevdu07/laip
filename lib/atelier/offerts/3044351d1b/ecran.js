var CORAIL = '#ff6f61', VERT = '#8fe3a8', OR = '#ffd28a', CREME = '#f4efe6';
var VERRES = ['lever', 'plante', 'echange'];
var NOMS = { lever: 'Semblant de boire', plante: 'Le vider dans la plante', echange: 'Le refiler à qui je flaire' }, ICONES = { lever: '🍷', plante: '🌿', echange: '🔄' };
var ORD = ['1er', '2e', '3e'];
var PHASES = { role: 'Les rôles', service: 'Le service', flair: 'Le flair', debat: 'Le débat', majordome: 'Le majordome', cloche: 'La cloche', accusation: 'Le dessert', revelation: 'Révélation' };
var SUJETS = { service: 'Qui a le verre plein ? Flairez en secret', debat: 'Qui est l’humain ? Racontez, ou mentez', majordome: 'Quel verre le majordome doit-il montrer à tous ?', accusation: 'Qui est l’humain ?' };
var CONSIGNES = { role: 'Tiens pour voir ton rôle', service: 'Qui a le verre plein ?', flair: 'Son verre est-il plein ?', debat: 'Qui est l’humain ?', majordome: 'Quel verre montrer à tous ?', cloche: 'La cloche se soulève…', accusation: 'Qui est l’humain ?', revelation: 'Les bougies s’éteignent…' };
// Les gains affichés sont les vrais : ils doublent à Minuit.
function mise(vue, m) { var x = vue.minuit ? 2 : 1; return m === 'nez' ? '+' + 2 * x + ' ou −' + x : '+' + 4 * x + ' ou −' + 3 * x; }
function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function ecoule(vue) { return vue.total ? vue.total - vue.reste : 0; }
function signe(g) { return (g > 0 ? '+' : g < 0 ? '−' : '') + Math.abs(g); }
function deux(vue) { return vue.nf === 2; }
function soustitre(vue) { return 'Dîner ' + vue.manche + ' sur ' + vue.manches + (vue.minuit ? ' · Minuit, points ×2' : '') + (vue.service && ['service', 'flair', 'debat', 'majordome', 'cloche'].indexOf(vue.phase) >= 0 ? ' · ' + ORD[vue.service - 1] + ' service' : ''); }
function mesFlairs(vue) { return (vue.flairs || []).filter(function (f) { return f.s === vue.service; }); }
function alerte(vue) { return (vue.alertes || []).indexOf(vue.service) >= 0; }
function ogive(c, x) { c.beginPath(); c.moveTo(x - 80, 440); c.lineTo(x - 80, 180); c.quadraticCurveTo(x - 80, 80, x, 40); c.quadraticCurveTo(x + 80, 80, x + 80, 180); c.lineTo(x + 80, 440); c.closePath(); }
// La télé montre une bande de 1600 × 720 du décor (y de HAUT à HAUT + 720) : la scène va presque d'un bord à l'autre de l'écran.
var HAUT = 130, BOUGIES = [150, 1440], VERRE_Y = 722;
function fond(kit, m) {
  return kit.calque(m ? 'fond-minuit' : 'fond', 1600, 900, function (c) {
    var g = c.createLinearGradient(0, 0, 1600, 0), i, k;
    g.addColorStop(0, m ? '#163a2d' : '#235a46'); g.addColorStop(1, m ? '#040b08' : '#0b241b'); c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
    for (i = 0; i < 4; i++) {
      var x = 230 + i * 380; ogive(c, x); c.fillStyle = m ? '#0a0c1e' : '#16244a'; c.fill();
      c.save(); ogive(c, x); c.clip(); c.fillStyle = 'rgba(255,255,255,.7)';
      for (k = 0; k < 14; k++) c.fillRect(x - 74 + (k * 53 + i * 31) % 148, 60 + (k * 97 + i * 41) % 370, 3, 3);
      if (i === 1) {
        var lg = c.createRadialGradient(x + 15, 160, 10, x + 15, 160, 150); lg.addColorStop(0, m ? 'rgba(220,60,50,.6)' : 'rgba(240,235,210,.5)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = lg; c.fillRect(x - 80, 0, 160, 440); c.fillStyle = m ? '#c8372c' : '#efe8cf'; c.beginPath(); c.arc(x + 15, 160, 46, 0, 7); c.fill();
        c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.arc(x + 30, 150, 10, 0, 7); c.arc(x + 4, 178, 7, 0, 7); c.fill();
      }
      c.restore(); ogive(c, x); c.strokeStyle = '#08150f'; c.lineWidth = 16; c.stroke();
      c.lineWidth = 6; c.beginPath(); c.moveTo(x, 50); c.lineTo(x, 440); c.moveTo(x - 80, 260); c.lineTo(x + 80, 260); c.stroke();
    }
    for (i = 0; i < 5; i++) {
      var tx = 40 + i * 380, tg = c.createLinearGradient(tx - 60, 0, tx + 60, 0);
      tg.addColorStop(0, '#2f7a5c'); tg.addColorStop(0.5, '#0f3a2b'); tg.addColorStop(1, '#06231a'); c.fillStyle = tg;
      c.beginPath(); c.moveTo(tx - 60, 0); c.lineTo(tx + 60, 0); c.quadraticCurveTo(tx + 40, 300, tx + 70, 560); c.lineTo(tx - 70, 560); c.quadraticCurveTo(tx - 40, 300, tx - 60, 0); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3;
      for (k = -30; k <= 30; k += 30) { c.beginPath(); c.moveTo(tx + k, 0); c.quadraticCurveTo(tx + k * 0.7, 300, tx + k * 1.2, 560); c.stroke(); }
    }
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 470, 1600, 430);
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 4; for (k = 0; k < 1600; k += 160) c.strokeRect(k + 12, 490, 136, 90);
    if (m) {
      c.fillStyle = '#e9dfc4'; c.strokeStyle = '#2a1a10'; c.lineWidth = 8; c.beginPath(); c.arc(800, 220, 56, 0, 7); c.fill(); c.stroke();
      for (k = 0; k < 12; k++) { var a = k * Math.PI / 6; c.lineWidth = 4; c.beginPath(); c.moveTo(800 + Math.sin(a) * 42, 220 - Math.cos(a) * 42); c.lineTo(800 + Math.sin(a) * 50, 220 - Math.cos(a) * 50); c.stroke(); }
      c.lineWidth = 7; c.beginPath(); c.moveTo(800, 220); c.lineTo(800, 176); c.moveTo(800, 220); c.lineTo(803, 190); c.stroke();
    }
    var lum = c.createRadialGradient(190, 480, 20, 190, 480, 700);
    lum.addColorStop(0, 'rgba(255,200,120,' + (m ? 0.18 : 0.3) + ')'); lum.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = lum; c.fillRect(0, 0, 1600, 900);
    c.fillStyle = 'rgba(200,230,215,.07)'; for (k = 0; k < 8; k++) { c.beginPath(); c.ellipse(100 + k * 200, 560 + (k % 3) * 15, 260, 40, 0, 0, 7); c.fill(); }
    if (m) { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, 1600, 900); }
  });
}
function nappe(kit) {
  return kit.calque('nappe', 1600, 900, function (c) {
    var i, k, x;
    c.fillStyle = '#06100c'; c.fillRect(0, 780, 1600, 120);
    c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(800, 805, 780, 32, 0, 0, 7); c.fill();
    var g = c.createLinearGradient(60, 0, 1540, 0); g.addColorStop(0, '#f3ead6'); g.addColorStop(1, '#8f8a7c');
    c.fillStyle = g; c.beginPath(); c.moveTo(90, 615); c.lineTo(1510, 615); c.lineTo(1570, 735); c.lineTo(30, 735); c.closePath(); c.fill();
    var g2 = c.createLinearGradient(40, 0, 1560, 0); g2.addColorStop(0, '#d9cfb8'); g2.addColorStop(1, '#6e695d');
    c.fillStyle = g2; c.fillRect(30, 735, 1540, 62);
    for (x = 30; x < 1560; x += 40) { c.beginPath(); c.arc(x + 20, 797, 20, 0, Math.PI); c.fill(); }
    c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 3; for (x = 120; x < 1560; x += 140) { c.beginPath(); c.moveTo(x, 739); c.lineTo(x - 8, 808); c.stroke(); }
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 735); c.lineTo(1570, 735); c.stroke();
    BOUGIES.forEach(function (cx) {
      c.fillStyle = '#7a5c26'; c.beginPath(); c.ellipse(cx, 668, 40, 10, 0, 0, 7); c.fill(); c.fillRect(cx - 6, 520, 12, 148);
      c.fillStyle = '#e0bf6a'; c.fillRect(cx - 6, 520, 4, 148);
      c.strokeStyle = '#b8913f'; c.lineWidth = 8; c.beginPath(); c.moveTo(cx - 40, 524); c.quadraticCurveTo(cx, 566, cx + 40, 524); c.stroke();
      c.fillStyle = '#efe6d2'; [-40, 0, 40].forEach(function (d) { c.fillRect(cx + d - 7, d ? 505 : 485, 14, d ? 20 : 36); });
    });
    for (i = 0; i < 6; i++) {
      var cx = 380 + i * 210; c.fillStyle = '#1b100b'; c.beginPath(); c.moveTo(cx - 70, 900); c.lineTo(cx - 70, 845); c.quadraticCurveTo(cx, 790, cx + 70, 845); c.lineTo(cx + 70, 900); c.fill();
      c.fillStyle = '#4a2e1c'; c.fillRect(cx - 70, 845, 10, 55); c.fillStyle = '#0a0604'; c.beginPath(); c.ellipse(cx, 865, 26, 18, 0, 0, 7); c.fill();
    }
    for (k = 0; k < 11; k++) { c.save(); c.translate(110, 800); c.rotate(-1.1 + k * 0.22); c.fillStyle = k % 2 ? '#2e6a44' : '#4c955f'; c.beginPath(); c.ellipse(0, -115, 24, 110, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2; c.stroke(); c.restore(); }
    c.fillStyle = '#5a3324'; c.beginPath(); c.moveTo(40, 790); c.lineTo(180, 790); c.lineTo(160, 900); c.lineTo(60, 900); c.fill();
    c.fillStyle = '#80503a'; c.fillRect(40, 790, 140, 14); c.fillRect(46, 804, 14, 90);
    c.fillStyle = 'rgba(200,230,215,.06)'; for (k = 0; k < 6; k++) { c.beginPath(); c.ellipse(150 + k * 280, 820, 240, 30, 0, 0, 7); c.fill(); }
  });
}
// Le majordome, arrivé au dîner 2 : debout à droite derrière la nappe, plateau à l'épaule. La cloche quitte le plateau quand il la soulève à table.
function majordome(c, t, sansCloche) {
  var x = 1540, y = 615 + Math.sin(t / 900) * 2, py = y - 205;
  c.save();
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y, 70, 14, 0, 0, 7); c.fill();
  c.fillStyle = '#0c0f0e'; c.beginPath(); c.moveTo(x - 50, y); c.lineTo(x - 42, y - 190); c.quadraticCurveTo(x, y - 215, x + 42, y - 190); c.lineTo(x + 50, y); c.closePath(); c.fill();
  c.fillStyle = '#efe9dc'; c.beginPath(); c.moveTo(x - 16, y - 200); c.lineTo(x + 16, y - 200); c.lineTo(x, y - 110); c.closePath(); c.fill();
  c.fillStyle = '#0c0f0e'; c.beginPath(); c.moveTo(x, y - 192); c.lineTo(x - 14, y - 200); c.lineTo(x - 14, y - 184); c.closePath(); c.moveTo(x, y - 192); c.lineTo(x + 14, y - 200); c.lineTo(x + 14, y - 184); c.closePath(); c.fill();
  c.fillStyle = '#c9d3cc'; c.beginPath(); c.ellipse(x, y - 236, 26, 32, 0, 0, 7); c.fill();
  c.fillStyle = '#16120f'; c.beginPath(); c.ellipse(x, y - 254, 27, 16, 0, Math.PI, 0); c.fill();
  c.strokeStyle = '#16120f'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 14, y - 238); c.lineTo(x - 5, y - 236); c.moveTo(x + 5, y - 236); c.lineTo(x + 14, y - 238); c.stroke();
  c.beginPath(); c.moveTo(x - 12, y - 218); c.quadraticCurveTo(x, y - 223, x + 12, y - 218); c.stroke();
  c.fillStyle = '#0c0f0e'; c.beginPath(); c.moveTo(x - 38, y - 188); c.lineTo(x - 70, py + 4); c.lineTo(x - 58, py + 14); c.lineTo(x - 28, y - 170); c.closePath(); c.fill();
  c.fillStyle = CREME; c.beginPath(); c.arc(x - 66, py + 6, 9, 0, 7); c.fill();
  c.fillStyle = '#9aa5a2'; c.fillRect(x - 118, py - 3, 96, 6);
  if (!sansCloche) {
    c.fillStyle = '#c3ccc9'; c.beginPath(); c.moveTo(x - 110, py - 3); c.bezierCurveTo(x - 110, py - 52, x - 30, py - 52, x - 30, py - 3); c.closePath(); c.fill();
    c.beginPath(); c.arc(x - 70, py - 42, 5, 0, 7); c.fill();
  }
  c.restore();
}
function flammes(c, t, eteint) {
  var s = 1 - eteint; if (s < 0.05) return;
  BOUGIES.forEach(function (x, k) {
    [-40, 0, 40].forEach(function (d, i) {
      var fx = x + d, fy = d ? 505 : 485, f = 1 + 0.18 * Math.sin(t / 90 + i * 2 + k);
      c.fillStyle = 'rgba(255,190,90,' + 0.2 * s + ')'; c.beginPath(); c.arc(fx, fy - 12, 34 * f * s, 0, 7); c.fill();
      c.fillStyle = OR; c.beginPath(); c.ellipse(fx, fy - 13, 7 * s, 16 * f * s, Math.sin(t / 200 + i) * 0.15, 0, 7); c.fill();
    });
  });
}
function verre(c, x, y, etat, a) {
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(0, 2, 28, 7, 0, 0, 7); c.fill(); c.rotate(a || 0);
  c.strokeStyle = 'rgba(235,245,240,.95)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-18, -2); c.lineTo(18, -2); c.moveTo(0, -2); c.lineTo(0, -34); c.stroke();
  c.beginPath(); c.moveTo(-24, -88); c.quadraticCurveTo(-26, -34, 0, -34); c.quadraticCurveTo(26, -34, 24, -88);
  c.fillStyle = 'rgba(200,230,220,.18)'; c.fill();
  if (etat !== '?') { c.save(); c.clip(); c.fillStyle = etat === 'plein' ? CORAIL : 'rgba(255,111,97,.3)'; c.fillRect(-30, etat === 'plein' ? -76 : -42, 60, 50); c.restore(); }
  c.stroke(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(-16, -80); c.quadraticCurveTo(-18, -55, -10, -44); c.stroke();
  if (etat === '?') { c.fillStyle = 'rgba(244,239,230,.55)'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('?', 0, -50); }
  c.restore();
}
function etatVerre(vue, id, el) {
  if (vue.phase === 'cloche' && vue.maj && vue.maj.cible === id && el > 1800) return vue.maj.plein ? 'plein' : 'vide';
  if (vue.phase === 'revelation' && el > 3000) return id === vue.humain ? 'plein' : 'vide';
  return '?';
}
function fleche(c, x1, y1, x2, y2, coul, ep) {
  var mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 110 - Math.abs(x2 - x1) * 0.1, a;
  c.strokeStyle = coul; c.lineWidth = ep; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(mx, my, x2, y2); c.stroke();
  a = Math.atan2(y2 - my, x2 - mx); c.fillStyle = coul; c.beginPath(); c.moveTo(x2, y2);
  c.lineTo(x2 - 26 * Math.cos(a - 0.45), y2 - 26 * Math.sin(a - 0.45)); c.lineTo(x2 - 26 * Math.cos(a + 0.45), y2 - 26 * Math.sin(a + 0.45)); c.fill();
}
// Le nom tient dans la place de son convive : la police rétrécit plutôt que de couper le nom.
function etiquette(c, nm, max) {
  var fs = 36, w;
  c.font = 'bold 36px sans-serif'; w = c.measureText(nm).width;
  if (w > max) { fs = Math.max(18, Math.floor(36 * max / w)); c.font = 'bold ' + fs + 'px sans-serif'; }
  return nm;
}
// Le visage reste entier au-dessus ; les pieds ne dépassent jamais sur la nappe.
function assise(T) { return 610 - 0.27 * T; }
function convive(c, kit, id, x, T, t, i, eteint, dy, fait, lg) {
  var y = assise(T) + Math.sin(t / 700 + i * 1.3) * 3, nm = id === kit.moi ? 'Toi' : kit.nom(id), ny = y - T * 0.62 - 12 - (dy || 0);
  c.save(); c.beginPath(); c.rect(x - T, 0, T * 2, 616); c.clip(); kit.perso(c, id, x, y, T, { eteint: eteint }); c.restore();
  etiquette(c, nm, lg || 260);
  c.textAlign = 'center'; c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(nm, x, ny);
  c.fillStyle = eteint ? '#7d8783' : CREME; c.fillText(nm, x, ny);
  if (fait) { c.font = 'bold 44px sans-serif'; c.strokeText('✔', x + T * 0.45, y - T * 0.35); c.fillStyle = VERT; c.fillText('✔', x + T * 0.45, y - T * 0.35); }
}
function cloche(c, kit, vue, x, el) {
  var lev = cl((el - 300) / 2200), y = VERRE_Y - 2 - lev * lev * 150;
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, VERRE_Y + 4, 62 - lev * 20, 10, 0, 0, 7); c.fill();
  c.save(); c.globalAlpha = cl((0.62 - lev) / 0.35); // elle s'efface en montant : le visage reste visible
  c.beginPath(); c.moveTo(x - 62, y); c.bezierCurveTo(x - 62, y - 120, x + 62, y - 120, x + 62, y); c.closePath(); c.fillStyle = '#7f8b88'; c.fill();
  c.beginPath(); c.moveTo(x - 62, y); c.bezierCurveTo(x - 62, y - 120, x + 12, y - 115, x + 4, y); c.closePath(); c.fillStyle = '#d4dcd9'; c.fill();
  c.beginPath(); c.moveTo(x - 62, y); c.bezierCurveTo(x - 62, y - 120, x + 62, y - 120, x + 62, y); c.closePath(); c.strokeStyle = '#1e2624'; c.lineWidth = 4; c.stroke();
  c.fillStyle = '#b9c3c0'; c.beginPath(); c.arc(x, y - 92, 10, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#5d6866'; c.fillRect(x - 70, y - 4, 140, 8); c.restore();
  if (lev > 0.65 && vue.maj.plein) kit.eclat('cl' + vue.manche, x, 640, { couleur: CORAIL, texte: 'PLEIN !', n: 30 });
}
function friseTele(c, kit, vue, el) {
  (vue.frise || []).forEach(function (g, i) {
    if (el < 6000 + i * 500) return;
    var x = 70 + i * 500, y = HAUT + 16;
    c.fillStyle = 'rgba(8,26,19,.94)'; c.fillRect(x, y, 460, 120); c.strokeStyle = g.verre === 'lever' ? CORAIL : OR; c.lineWidth = 4; c.strokeRect(x, y, 460, 120);
    c.textAlign = 'left'; c.fillStyle = CREME; c.font = 'bold 28px sans-serif'; c.fillText(ORD[i] + ' service', x + 20, y + 42);
    c.font = '30px sans-serif'; c.fillStyle = g.verre === 'lever' ? CORAIL : VERT;
    c.fillText(g.verre === 'lever' ? '🍷 verre plein' : g.verre === 'plante' ? '🌿 vidé dans la plante' : '🔄 refilé à ' + kit.nom(g.cible), x + 20, y + 92);
  });
}
// P : positions de la table. X abscisse, Y sommet de l'étiquette du nom (les flèches partent et arrivent au-dessus), dy décalage des noms alternés.
function revelation(c, kit, vue, P, T, el, nuit, t) {
  var X = P.X, Y = P.Y;
  var acc = vue.convives.filter(function (id) { var a = vue.accus[id]; return a && a.cible && X[a.cible] !== undefined; });
  acc.forEach(function (id, j) { if (el > 300 + j * 2600 / acc.length) { var a = vue.accus[id]; fleche(c, X[id], Y[id] - 8, X[a.cible], Y[a.cible] - 6, kit.joueur(id).couleur, a.mise === 'crocs' ? 10 : 4); } });
  if (nuit > 0) { c.fillStyle = 'rgba(2,8,6,' + nuit * 0.65 + ')'; c.fillRect(0, HAUT, 1600, 720); }
  var hx = X[vue.humain], hy = Y[vue.humain]; if (hx === undefined || el < 3000) return;
  for (var r = 4; r > 0; r--) { c.fillStyle = 'rgba(255,210,140,' + 0.09 * nuit + ')'; c.beginPath(); c.arc(hx, assise(T), T * 0.4 + r * 30, 0, 7); c.fill(); }
  convive(c, kit, vue.humain, hx, T, t, P.i[vue.humain], false, P.dy[vue.humain], false, P.lg); verre(c, hx, VERRE_Y, 'plein', 0);
  var pr = cl((el - 3300) / 1400), sx = Math.cos(pr * Math.PI), dos = sx > 0;
  c.save(); c.translate(hx, hy - 34); c.scale(Math.max(0.02, Math.abs(sx)), 1);
  c.fillStyle = dos ? '#1d3b30' : '#fff4ea'; c.fillRect(-95, -36, 190, 72); c.strokeStyle = OR; c.lineWidth = 4; c.strokeRect(-95, -36, 190, 72);
  c.fillStyle = dos ? OR : CORAIL; c.font = 'bold 36px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(dos ? '?' : 'HUMAIN', 0, 2); c.restore(); c.textBaseline = 'alphabetic';
  if (pr > 0.5) kit.eclat('h' + vue.manche, hx, hy - 40, { couleur: CORAIL, texte: vue.demasque ? 'Dans le mille !' : 'Pas une goutte !', n: 40 });
  if (el > 6000) {
    friseTele(c, kit, vue, el);
    vue.convives.forEach(function (id) { var g = vue.gains ? vue.gains[id] : undefined; if (g !== undefined) kit.eclat('g' + vue.manche + id, X[id], Y[id] - 20, { couleur: g > 0 ? VERT : g < 0 ? CORAIL : CREME, texte: signe(g), n: g > 0 ? 16 : 6 }); });
  }
}
function scene(c, vue, kit) {
  var t = performance.now(), ids = vue.convives, n = ids.length, p = vue.phase, el = kit.doux('el', ecoule(vue), 1500);
  var T = Math.min(190, 1150 / Math.max(1, n - 1)), nuit = p === 'revelation' ? cl((el - 3000) / 1200) : 0;
  var P = { X: {}, Y: {}, dy: {}, i: {}, lg: 300 }, X = P.X, Y = P.Y;
  c.save(); c.translate(0, -HAUT); c.drawImage(fond(kit, vue.minuit), 0, 0, 1600, 900);
  if (vue.manche >= 2) majordome(c, t, p === 'cloche');
  ids.forEach(function (id, i) {
    X[id] = n > 1 ? 270 + 1050 * i / (n - 1) : 800; P.dy[id] = n > 7 && i % 2 ? 40 : 0; P.i[id] = i;
    Y[id] = assise(T) - T * 0.62 - 12 - (n > 7 ? 40 : 0) - 40; // au-dessus des noms, les deux rangées comprises
  });
  var coche = ['service', 'debat', 'majordome', 'accusation'].indexOf(p) >= 0;
  // Place d'un nom : l'écart entre deux convives, doublé quand les noms alternent sur deux hauteurs.
  P.lg = n > 1 ? Math.min(300, 1050 / (n - 1) * (n > 7 ? 2 : 1) - 12) : 300;
  ids.forEach(function (id, i) { convive(c, kit, id, X[id], T, t, i, nuit > 0.5 && id !== vue.humain, P.dy[id], coche && vue.faits.indexOf(id) >= 0, P.lg); });
  c.drawImage(nappe(kit), 0, 0, 1600, 900); flammes(c, t, nuit);
  var bascule = p === 'flair' ? Math.sin(el / 260) * 0.4 * cl((3200 - el) / 800) : 0;
  ids.forEach(function (id) { verre(c, X[id], VERRE_Y, etatVerre(vue, id, el), bascule); });
  if (p === 'cloche' && vue.maj && X[vue.maj.cible] !== undefined) cloche(c, kit, vue, X[vue.maj.cible], el);
  // Les arcs partent au-dessus du nom de l'auteur et se posent au-dessus du nom visé : ils ne traversent plus les étiquettes.
  if (vue.votes) ids.forEach(function (id) { var v = vue.votes[id]; if (v && X[v] !== undefined) fleche(c, X[id], Y[id] - 8, X[v], Y[v] - 6, kit.joueur(id).couleur, 5); });
  if (p === 'debat' && vue.soupcons) {
    var nb = {};
    ids.forEach(function (id) {
      var v = vue.soupcons[id]; if (!v || X[v] === undefined) return;
      nb[v] = (nb[v] || 0) + 1;
      fleche(c, X[id], Y[id] - 40, X[v], Y[v] - 40, kit.joueur(id).couleur, 4);
    });
    // Le doigt se pose au-dessus de l'étiquette, une fois par suspect, avec le nombre de doigts.
    c.textAlign = 'center';
    Object.keys(nb).forEach(function (v) {
      c.font = '38px sans-serif'; c.fillText('👇', X[v], Y[v] + 2);
      if (nb[v] > 1) { c.font = 'bold 28px sans-serif'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText('×' + nb[v], X[v] + 36, Y[v] - 4); c.fillStyle = CREME; c.fillText('×' + nb[v], X[v] + 36, Y[v] - 4); }
    });
  }
  if (p === 'revelation' && vue.humain && vue.accus) revelation(c, kit, vue, P, T, el, nuit, t);
  kit.effets(c); c.restore();
}
// Téléphone en mode immersif : la même table vue de près, en rangées de 3 ou 4, avec le nom écrit en grand sur la nappe.
function tailleMini(vue) { var n = vue.convives.length, col = n <= 6 ? 3 : 4; return { col: col, ht: n <= 6 ? 176 : 150, rangs: Math.ceil(n / col) }; }
function miniTable(c, vue, kit, W, H) {
  var t = performance.now(), M = tailleMini(vue), p = vue.phase, el = kit.doux('elm', ecoule(vue), 1500), ids = vue.convives, lc = W / M.col, T = M.col === 3 ? 108 : 88, nb = {}, k;
  var nuit = p === 'revelation' ? cl((el - 3000) / 1200) : 0, vus = p === 'debat' ? vue.soupcons : p === 'majordome' || p === 'cloche' ? vue.votes : null;
  for (k in vus || {}) nb[vus[k]] = (nb[vus[k]] || 0) + 1;
  c.drawImage(fond(kit, vue.minuit), 0, 0, 1600, 900, 0, 0, W, Math.max(H, W * 0.5625)); c.fillStyle = 'rgba(4,16,11,' + (0.45 + 0.35 * nuit) + ')'; c.fillRect(0, 0, W, H);
  ids.forEach(function (id, i) {
    var rg = Math.floor(i / M.col), dans = Math.min(M.col, ids.length - rg * M.col), x = (W - dans * lc) / 2 + (i % M.col + 0.5) * lc, bas = (rg + 1) * M.ht - 44, y = bas - 0.27 * T;
    var hum = nuit > 0.5 && id === vue.humain, eteint = nuit > 0.5 && !hum, nm = id === kit.moi ? 'Toi' : kit.nom(id);
    if (i % M.col === 0) { c.fillStyle = nuit > 0.5 ? '#6d675b' : '#e4dac3'; c.fillRect((W - dans * lc) / 2 + 4, bas, dans * lc - 8, 40); }
    if (hum || vue.maj && p === 'cloche' && vue.maj.cible === id) { c.fillStyle = 'rgba(255,210,138,.35)'; c.beginPath(); c.arc(x - 16, y, T * 0.66, 0, 7); c.fill(); }
    c.save(); c.beginPath(); c.rect(x - lc / 2, bas - M.ht, lc, M.ht); c.clip(); kit.perso(c, id, x - 16, y, T, { eteint: eteint }); c.restore();
    c.save(); c.translate(x + T * 0.5 + 10, bas + 2); c.scale(0.82, 0.82); verre(c, 0, 0, etatVerre(vue, id, el), 0); c.restore();
    if (hum) { c.fillStyle = CORAIL; c.fillRect(x - lc / 2 + 4, bas, lc - 8, 40); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; k = 32; c.font = 'bold 32px sans-serif'; while (k > 22 && c.measureText(nm).width > lc - 16) { k -= 1; c.font = 'bold ' + k + 'px sans-serif'; }
    if (id === kit.moi && !hum) { c.fillStyle = '#17352b'; c.fillRect(x - 44, bas + 2, 88, 36); }
    c.fillStyle = id === kit.moi && !hum ? CREME : '#14211d'; c.fillText(nm, x, bas + 21); c.textBaseline = 'alphabetic';
    c.textAlign = 'left'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.85)';
    if (nb[id]) { c.font = 'bold 30px sans-serif'; k = (p === 'debat' ? '👇' : '🛎️') + nb[id]; c.strokeText(k, x - lc / 2 + 6, bas - M.ht + 78); c.fillStyle = CREME; c.fillText(k, x - lc / 2 + 6, bas - M.ht + 78); }
    if (['service', 'debat', 'majordome', 'accusation'].indexOf(p) >= 0 && vue.faits.indexOf(id) >= 0) { c.font = 'bold 34px sans-serif'; c.strokeText('✔', x + T * 0.42, bas - T * 0.86); c.fillStyle = VERT; c.fillText('✔', x + T * 0.42, bas - T * 0.86); }
    c.textAlign = 'center';
  });
}
function mini(vue, kit, cmd) {
  if (kit.social || cmd && vue.convives.length > 8) return null;
  var M = tailleMini(vue), H = M.rangs * M.ht;
  return kit.h('div.mini' + (cmd ? '.cmd' : ''), { style: 'max-height:' + Math.round(H / 2 + 20) + 'px' }, kit.toile('mini' + M.col + '-' + M.rangs, 720, H, function (c) { miniTable(c, vue, kit, 720, H); }));
}
function sons(vue, kit) {
  var m = vue.manche, k = m + '-' + vue.service, el = ecoule(vue), moi = kit.moi;
  if (vue.phase === 'role') kit.cri('coeur', 'role' + m);
  if (moi && vue.phase === 'service' && vue.choix) kit.son('clic', 'c' + k + (vue.choix.cibles || []).join(',') + vue.choix.verre);
  if (moi && vue.phase === 'majordome' && vue.vote) kit.son('clic', 'v' + m + vue.vote);
  if (moi && vue.phase === 'debat' && vue.soupcons && vue.soupcons[moi]) kit.son('clic', 'p' + k + vue.soupcons[moi]);
  if (moi && vue.phase === 'accusation' && vue.accuse) kit.son('clic', 'a' + m + vue.accuse.cible + vue.accuse.mise);
  // Le flair et l'alerte ne sonnent et ne vibrent que lorsque le joueur tient sa carte : le voisin n'apprend rien.
  if (moi && vue.phase === 'flair' && vue.voit) {
    if (mesFlairs(vue).some(function (f) { return f.plein; })) { kit.cri('sifflement', 'f' + k); kit.vibrer(200, 'f' + k); }
    if (alerte(vue)) { kit.cri('sursaut', 'x' + k); kit.vibrer(300, 'x' + k); }
  }
  if (vue.phase === 'cloche' && vue.maj && el > 1800) { if (vue.maj.plein) kit.cri('cri', 'cl' + m); else kit.son('tic', 'cl' + m); }
  if (vue.phase === 'revelation' && el > 3300) kit.cri(vue.demasque ? 'hurlement' : 'ricanement', 'r' + m);
  if (vue.bilan) {
    var l = vue.bilan.lignes.filter(function (x) { return x.id === moi; })[0];
    if (l) kit.son(l.gain > 0 ? 'bien' : 'mal', 'b' + m); else kit.son('top', 'b' + m);
    if (vue.manche === vue.manches) { kit.son('fin', 'fin'); kit.fete('fin', '🧛'); }
  }
}
// Pendant la révélation, les points n'incluent les gains du dîner qu'à partir de 6 s, quand ils montent à l'écran.
function meneur(vue, kit) {
  var avec = vue.phase === 'revelation' && vue.gains && ecoule(vue) >= 6000, pts = {}, b = null;
  vue.convives.forEach(function (id) { pts[id] = (vue.points[id] || 0) + (avec ? (vue.gains[id] || 0) : 0); if (b === null || pts[id] > pts[b]) b = id; });
  return b !== null && pts[b] > 0 ? 'En tête : ' + kit.nom(b) + ', ' + pts[b] + ' pts' : 'Personne ne mène encore';
}
function bandeau(vue, kit) {
  var h = kit.h, p = vue.phase, el = ecoule(vue);
  if (p === 'role') return h('h1', {}, 'Regardez votre rôle en secret' + (vue.manche > 1 ? ' : l’humain a changé' : ''));
  if (p === 'flair') return h('h1', {}, 'Les verres sont flairés…');
  if (p === 'cloche' && vue.maj) return h('h1', {}, 'Le majordome soulève le verre de ' + kit.nom(vue.maj.cible) + (el > 1800 ? (vue.maj.plein ? ' : PLEIN !' : ' : vide.') : '…'));
  if (p === 'revelation') return h('h1', {}, el < 3000 ? 'Les accusations tombent…' : el < 6000 ? 'L’humain était…' : (vue.humain ? kit.nom(vue.humain) + ' était humain !' : ''));
  var sujet = p === 'accusation' ? SUJETS[p] + ' Je crois : ' + mise(vue, 'nez') + ' · Je le jure : ' + mise(vue, 'crocs') : SUJETS[p] || '';
  // Le verdict du majordome suit le sujet ; les coches au-dessus des convives disent qui a répondu.
  return h('div.ligne.infos', {}, h('h1', {}, sujet), p === 'debat' && vue.maj ? h('p.sous', {}, '🛎️ ' + kit.nom(vue.maj.cible) + ' : ' + (vue.maj.plein ? 'PLEIN' : 'vide')) : null);
}
// Le but de chaque camp, en grand sur la télé, au début de chaque dîner.
function but(kit) {
  var h = kit.h;
  return h('div.but', {},
    h('div.camp', {}, h('span.enorme', {}, '🧛'), h('div', {}, h('h2.bien', {}, 'Vampires : trouvez l’humain'), h('p', {}, 'Son verre reste plein.'))),
    h('div.camp', {}, h('span.enorme', {}, '🧑'), h('div', {}, h('h2.mal', {}, 'Humain : ne te fais pas trouver'), h('p', {}, 'Ton verre plein te trahit.'))));
}
function tele(vue, kit) {
  var h = kit.h; sons(vue, kit);
  if (vue.bilan) return kit.bilan(vue.bilan);
  return h('div.colonne.tv', {},
    h('div.ligne.tete', {}, h('b', {}, soustitre(vue) + ' · ' + (PHASES[vue.phase] || '')), h('span', {}, meneur(vue, kit))),
    vue.reste !== null ? kit.temps(vue.reste, vue.total) : null,
    h('div.scene', {}, kit.toile('table', 1600, 720, function (c) { scene(c, vue, kit); }), vue.phase === 'role' ? but(kit) : null),
    h('div.pied.ligne', {}, bandeau(vue, kit)));
}
// La carte garde la même place ouverte ou fermée : le bouton ne bouge pas sous le doigt.
function secret(vue, kit, contenu) {
  var h = kit.h;
  return [vue.voit ? h('div.carte.secret.ouvert', {}, contenu) : h('div.carte.secret', {}, h('p.geant', {}, '🔒'), h('p.sous', {}, 'Caché : ton voisin regarde')),
    kit.tenir('Tenir pour voir', { t: 'voir', v: true }, { t: 'voir', v: false })];
}
function roleCarte(vue, kit) {
  var h = kit.h, hum = vue.role === 'humain', n7 = vue.convives.length >= 7, x = vue.minuit ? 2 : 1;
  return [h('p.enorme', {}, hum ? '🧑' : '🧛'), h('h2.' + (hum ? 'mal' : 'bien'), {}, hum ? 'Tu es HUMAIN' : 'Tu es vampire'),
    h('p.butmoi', {}, hum ? 'Ton but : que personne ne te trouve.' : 'Ton but : trouver l’humain.'),
    h('p', {}, hum ? 'Ton verre reste plein et te trahit. Tu peux le vider une fois, et le refiler une fois.' : 'Son verre reste plein. Flaire les autres pour le trouver. Attention, il peut le refiler !'),
    h('p.sous', {}, hum ? 'De +' + (n7 ? 1 : 2) * x + ' si personne ne te trouve à −' + (n7 ? 3 : 4) * x + ' si tous te trouvent' : 'Bonne accusation : +' + 2 * x + ' ou +' + 4 * x)];
}
function carnet(vue, kit) {
  var h = kit.h, l = [h('b', {}, vue.role === 'humain' ? '🧑 Tu es HUMAIN, cache-toi' : '🧛 Vampire, trouve l’humain')];
  vue.flairs.forEach(function (f) { l.push(h('p', {}, ORD[f.s - 1] + ' service · ' + kit.nom(f.cible) + ' : ', h('b.' + (f.plein ? 'mal' : 'bien'), {}, f.plein ? 'PLEIN' : 'vide'))); });
  vue.alertes.forEach(function (s) { l.push(h('p.mal', {}, ORD[s - 1] + ' service · on t’a refilé le verre plein')); });
  if (vue.role === 'humain') vue.gestes.forEach(function (g, i) { l.push(h('p.sous', {}, ORD[i] + ' service · ' + (g.verre === 'echange' ? 'refilé à ' + kit.nom(g.cible) : g.verre === 'plante' ? 'vidé dans la plante' : 'resté plein'))); });
  if (!vue.flairs.length) l.push(h('p.sous', {}, 'Rien flairé pour l’instant.'));
  return l;
}
// Les convives en gros boutons. Peu nombreux : deux colonnes et un grand visage ; au-delà de six autres : trois colonnes serrées.
function grille(vue, kit, choisi, fabrique, note) {
  var autres = vue.convives.filter(function (id) { return id !== kit.moi; }), peu = autres.length <= 6;
  return kit.h('div.serre.gens' + (peu ? '.peu' : '.foule'), {}, kit.choix(autres.map(function (id) {
    var j = kit.joueur(id), est = choisi === id || (choisi instanceof Array && choisi.indexOf(id) >= 0);
    return { texte: kit.nom(id) + (note ? note(id) : ''), icone: j ? j.emoji : '', action: fabrique(id), choisi: est };
  }), { colonnes: peu ? 2 : 3 }));
}
function attente(vue, kit, texte) {
  var l = vue.convives.filter(function (id) { return vue.faits.indexOf(id) < 0 && id !== kit.moi; }).map(function (id) { return kit.nom(id); });
  return kit.h('p.sous.centre.attente', {}, texte + (l.length > 3 ? ' · on attend ' + l.length + ' convives' : l.length ? ' · on attend ' + l.join(', ') : ' · tout le monde est prêt'));
}
// Révélation au téléphone : ma propre accusation en grand, puis ✔/✘ quand l'humain se retourne, puis mon gain quand il monte.
function maRevelation(vue, kit, el) {
  var h = kit.h, moi = kit.moi, a = vue.accuse, hum = vue.role === 'humain', l = [];
  if (!vue.humain) return [h('p.geant', {}, '🕯️'), h('h2', {}, 'Les bougies s’éteignent…')];
  var mise = a && a.cible ? (a.mise === 'crocs' ? '🦷 Je le jure :' : '👃 Je crois :') : null;
  l.push(h('p.sous', {}, hum ? 'Ton accusation (du bluff)' : 'Ton accusation'));
  l.push(h('h2.geant', {}, mise ? mise + ' ' + kit.nom(a.cible) : 'Personne accusé'));
  if (el >= 3300) {
    if (hum) l.push(h('h2.' + (vue.demasque ? 'mal' : 'bien'), {}, vue.demasque ? '✘ Démasqué !' : '✔ Pas une goutte !'));
    else if (!mise) l.push(h('h2.mal', {}, '✘ Silence : l’humain était ' + kit.nom(vue.humain)));
    else if (a.cible === vue.humain) l.push(h('h2.bien', {}, '✔ C’était l’humain !'));
    else l.push(h('h2.mal', {}, '✘ L’humain était ' + kit.nom(vue.humain)));
  } else l.push(h('p.sous', {}, 'L’humain va se retourner…'));
  var g = vue.gains ? vue.gains[moi] : undefined;
  if (el >= 6000 && typeof g === 'number') {
    l.push(h('p.verdict.' + (g > 0 ? 'bien' : g < 0 ? 'mal' : 'sous'), {}, signe(g)));
    l.push(h('p.sous', {}, 'point' + (Math.abs(g) > 1 ? 's' : '') + ' ce dîner' + (vue.minuit ? ' · Minuit ×2' : '')));
  }
  return l;
}
function corpsTel(vue, kit) {
  var h = kit.h, p = vue.phase, el = ecoule(vue), c, a, info = kit.social ? null : h('p.sous.centre.info', {}, vue.annonce);
  if (p === 'role') return secret(vue, kit, roleCarte(vue, kit));
  if (p === 'service') {
    c = vue.choix || {};
    var cs = c.cibles || [], k = Math.min(vue.nf || 1, vue.convives.length - 1), pret2 = cs.length >= k && c.verre;
    // Les deux choix sont sans rapport : chacun a son titre. Le texte est le même pour les deux rôles, un voisin n'apprend rien.
    var effet = c.verre === 'lever' ? 'ton verre reste plein, on peut te repérer' : c.verre === 'plante' ? 'ton verre est vide, tu es à l’abri' : c.verre ? 'ton verre plein passe à ' + (cs.length ? kit.nom(cs[0]) : 'qui tu flaires') : '';
    return [h('h3.etape', {}, h('b', {}, '1'), k === 2 ? 'Qui flaires-tu ? (deux personnes)' : 'Qui flaires-tu ?'), grille(vue, kit, cs, function (id) { return { t: 'service', cible: id }; }),
      h('h3.etape', {}, h('b', {}, '2'), 'Et ton verre à toi ?'),
      h('div.serre.verres', {}, kit.choix(VERRES.map(function (x) { return { texte: NOMS[x], icone: ICONES[x], action: { t: 'service', verre: x }, choisi: c.verre === x, desactive: x !== 'lever' && vue.utilise[x] }; }), { colonnes: 3 })),
      h('p.centre.effet', {}, effet ? 'Humain : ' + effet + '.' : 'Vampire : ton geste ne change rien, bluffe.'),
      attente(vue, kit, pret2 ? 'C’est noté' : !cs.length ? 'Choisis qui flairer' : cs.length < k ? 'Encore une personne à flairer' : 'Et ton verre ?')];
  }
  if (p === 'flair') {
    var fs = mesFlairs(vue), plein = fs.some(function (f) { return f.plein; });
    var choc = vue.voit && (plein || alerte(vue));
    var contenu = fs.length ? [h('p.enorme', {}, plein ? '🩸' : '💨')].concat(fs.map(function (f) { return h('h2.' + (f.plein ? 'mal' : 'bien'), {}, kit.nom(f.cible) + ' : ' + (f.plein ? 'PLEIN' : 'VIDE')); })) : [h('h2', {}, 'Tu n’as rien flairé.')];
    if (alerte(vue)) contenu.push(h('p.mal', {}, 'L’humain t’a refilé son verre plein !'));
    else if (fs.length) contenu.push(h('p', {}, vue.role === 'humain' ? 'Sers-t’en pour bluffer.' : plein ? 'C’est l’humain… ou sa victime, s’il a refilé son verre.' : 'Sans doute vampire… ou l’humain a vidé son verre.'));
    return [choc ? h('div.flash', {}) : null, secret(vue, kit, contenu), mini(vue, kit)];
  }
  if (p === 'debat') {
    var pret = vue.faits.indexOf(kit.moi) >= 0, sp = vue.soupcons || {}, doigt = sp[kit.moi] || null;
    var doigts = function (id) { var n = Object.keys(sp).filter(function (x) { return sp[x] === id; }).length; return n ? ' 👇' + n : ''; };
    // Le carnet s'ouvre par-dessus les suspects : rien ne bouge sous le doigt qui le tient.
    return [h('div.pointe', {},
      h('p.sous.centre', {}, vue.maj ? 'Majordome : verre de ' + kit.nom(vue.maj.cible) + (vue.maj.plein ? ' PLEIN' : ' vide') : doigt ? '👉 Tu pointes ' + kit.nom(doigt) : '👉 Pointe un suspect, tout le monde le voit'),
      grille(vue, kit, doigt, function (id) { return { t: 'soupcon', cible: doigt === id ? null : id }; }, doigts),
      vue.voit ? h('div.carte.secret.ouvert.carnet', {}, carnet(vue, kit)) : null),
      h('div.grille.deux.duo', {}, kit.tenir('🔒 Carnet', { t: 'voir', v: true }, { t: 'voir', v: false }),
        kit.bouton(pret ? 'Prêt ✔' : 'Prêt', { t: 'pret' }, { classe: 'principal', desactive: pret })),
      attente(vue, kit, pret ? 'Tu es prêt' : 'Tiens le carnet pour relire'), mini(vue, kit, true)];
  }
  if (p === 'majordome') return [grille(vue, kit, vue.vote, function (id) { return { t: 'majordome', cible: id }; }), attente(vue, kit, vue.vote ? 'Tu as choisi ' + kit.nom(vue.vote) : 'Choisis un verre'), mini(vue, kit, true)];
  if (p === 'cloche') return [h('div.carte.revel', {}, h('p.enorme', {}, vue.maj && el > 1800 ? (vue.maj.plein ? '🍷' : '💨') : '🛎️'), vue.maj ? h('h2', {}, 'Le verre de ' + kit.nom(vue.maj.cible)) : null, h('p.verdict.' + (vue.maj && el > 1800 && vue.maj.plein ? 'mal' : 'sous'), {}, vue.maj && el > 1800 ? (vue.maj.plein ? 'PLEIN !' : 'vide') : '…')), mini(vue, kit)];
  if (p === 'accusation') {
    a = vue.accuse || {};
    return [grille(vue, kit, a.cible, function (id) { return { t: 'accuse', cible: id }; }),
      h('div.serre.mises', {}, kit.choix([{ texte: 'Je crois (' + mise(vue, 'nez') + ')', icone: '👃', action: { t: 'accuse', mise: 'nez' }, choisi: a.mise === 'nez' },
        { texte: 'Je le jure (' + mise(vue, 'crocs') + ')', icone: '🦷', action: { t: 'accuse', mise: 'crocs' }, choisi: a.mise === 'crocs' }], { colonnes: 2 })),
      attente(vue, kit, a.cible && a.mise ? 'Tu accuses ' + kit.nom(a.cible) + ' · ' + (a.mise === 'nez' ? 'je crois' : 'juré') : 'Une personne, puis ta mise'),
      h('p.sous.centre', {}, vue.role === 'humain' ? 'Ton accusation ne compte pas : bluffe.' : 'Ne rien choisir : −' + (vue.minuit ? 2 : 1) + '. Jurer à tort et finir dernier : pénalité.'), mini(vue, kit, true)];
  }
  if (p === 'revelation') return [h('div.carte.revel', {}, maRevelation(vue, kit, el)), mini(vue, kit)];
  return [h('p.centre', {}, 'Un instant…'), info];
}
// Bilan : mon résultat une seule fois, en grand ; dessous, les autres avec leur gain et leur total de la soirée.
function monBilan(vue, kit) {
  var h = kit.h, l = vue.bilan.lignes.filter(function (x) { return x.id === kit.moi; })[0];
  if (!l) return null;
  var g = typeof l.gain === 'number' ? l.gain : 0, pts = vue.points || {}, total = pts[kit.moi] || 0;
  var rang = 1 + vue.bilan.lignes.filter(function (x) { return (pts[x.id] || 0) > total; }).length;
  return h('div.carte.mabilan', {}, h('p.verdict.' + (g > 0 ? 'bien' : g < 0 ? 'mal' : 'sous'), {}, signe(g)),
    h('div', {}, h('p', {}, (l.role ? l.role + ' · ' : '') + l.valeur), h('p.sous', {}, 'Dîner ' + vue.bilan.manche + ' : ' + (l.place === 1 ? '1re' : l.place + 'e') + ' place'), h('p.sous', {}, 'Soirée : ' + signe(total) + (Math.abs(total) > 1 ? ' pts, ' : ' pt, ') + (rang === 1 ? '1re' : rang + 'e') + ' place')));
}
function lesAutres(vue, kit) {
  var h = kit.h, pts = vue.points || {}, tot = function (x) { return pts[x.id] || 0; }, tous = vue.bilan.lignes, peu = tous.length <= 6;
  // Rangés par total de la soirée, avec leur vrai rang (le mien est dans ma carte).
  var l = tous.filter(function (x) { return x.id !== kit.moi; }).sort(function (a, b) { return tot(b) - tot(a) || (b.gain || 0) - (a.gain || 0); });
  return h('div.autres' + (peu ? '.peu' : ''), { style: 'max-height:' + (peu ? l.length : Math.ceil(l.length / 2)) * 62 + 'px' }, l.map(function (x) {
    var j = kit.joueur(x.id), g = x.gain || 0;
    return h('div.autre', { cle: 'a' + x.id }, h('span.sous.rg', {}, String(1 + tous.filter(function (y) { return tot(y) > tot(x); }).length)), h('span.tete-j', {}, j ? j.emoji : ''), h('div.qui', {}, h('b', {}, kit.nom(x.id)), peu ? h('span.sous', {}, x.valeur) : null), h('b.' + (g > 0 ? 'bien' : g < 0 ? 'mal' : 'sous'), {}, signe(g)), h('span.sous.tot', {}, signe(pts[x.id] || 0)));
  }));
}
function bilanTel(vue, kit) {
  var h = kit.h, b = vue.bilan;
  return h('div.colonne.tel.bilan-tel' + (kit.social ? '.social' : ''), {}, h('h2.centre', {}, b.titre), monBilan(vue, kit), b.rappel ? h('p.centre.rappel-tel', {}, h('span.sous', {}, 'L’humain : '), h('b', {}, b.rappel.r)) : null,
    kit.social ? null : h('p.sous.legende', {}, 'Gain du dîner, puis total'), kit.social ? null : lesAutres(vue, kit));
}
function telephone(vue, kit) {
  var h = kit.h; sons(vue, kit);
  if (vue.bilan) return bilanTel(vue, kit);
  if (!vue.role) return h('div.colonne.centre', {}, h('p.geant', {}, '🕯️'), h('h2', {}, 'Le dîner continue sans toi.'));
  var consigne = CONSIGNES[vue.phase] || '';
  return h('div.colonne.tel' + (kit.social ? '.social' : ''), {},
    h('div.tete', {}, h('b', {}, consigne), h('span.sous', {}, soustitre(vue))),
    vue.reste !== null ? kit.temps(vue.reste, vue.total) : null,
    corpsTel(vue, kit));
}
function ecran(vue, kit) { return kit.tele ? tele(vue, kit) : telephone(vue, kit); }