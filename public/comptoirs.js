// La Guerre des comptoirs, côté écrans : la rue en direct, le comptoir au pouce, les paris et les votes du public, et la télé.
var Modules = window.Modules || {};
Modules.comptoirs = (function () {
  var D = ComptoirsDessin, ROLES = ['fetarde', 'videur', 'lanceur', 'fut'], NOMS = { fetarde: 'Fêtarde', videur: 'Videur', lanceur: 'Lanceur', fut: 'Fût' }, BAT = { fetarde: 'bat le lanceur', videur: 'bat la fêtarde', lanceur: 'bat le videur', fut: 'casse la porte' };
  var U = 26, MARGE = 232, KB = 1.2, KH = 1.1, OR = '#ffd05a', ROUGE = '#ff4f5e', MENTHE = '#7fd8b4', police = 'px Bricolage, system-ui, sans-serif';
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  // Deux couleurs trop proches se confondraient dans la rue : le bar de droite en change.
  function rvb(c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); }
  function ecart(a, b) { a = rvb(a); b = rvb(b); return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }
  function couleurs(d) { var a = d.camps[0].couleur, b = d.camps[1].couleur; if (ecart(a, b) < 170) b = ['#3fd0a0', '#4d9dff', '#ffc94a', '#ff6a4d'].sort(function (x, y) { return ecart(y, a) - ecart(x, a); })[0]; return [a, b]; }
  function vignette(role, ep, couleur, l, h2, k) { var c = document.createElement('canvas'), q = Math.min(2, window.devicePixelRatio || 1); c.width = l * q; c.height = h2 * q; var g = c.getContext('2d'); g.scale(q, q); D.habitue(g, role, ep, l / 2 - (role === 'fut' ? 2 : 0), h2 - 5, k || (h2 - 8) / (role === 'fut' ? 132 : 134), 1, { pas: 0.9, bouge: true, frappe: role === 'lanceur' ? 0.1 : 0, couleur: couleur, graine: 0, t: 1 }); return c; }

  // ---------- la rue ----------
  // options : tele (toute la rue) ; sinon la caméra suit la bagarre, et chacun voit son bar à gauche.
  function Scene(options) {
    var toile = h('canvas.cw-toile'), g = toile.getContext('2d'), S = null, F = null, vivante = true, cadres = [], base = null, retard = 170, manche = -1, C = ['#ff6a4d', '#3fd0a0'], dpr = 1, larg = 0, haut = 0, k = 1, sol = 0, L = 44, fonds = {}, montre = [-1, -1], fondu = [0, 0], cam = null, tire = null, corps = {}, partis = [], jets = [], tirs = [], eclats = [], coups = [], secoue = 0, avant = 0, inverse = false, vies = [1, 1], recul = [0, 0], vise = [0.3, 0.3], fuyards = [], tailleFond = '';
    function largeurVue() { return 2 * MARGE + L * U; }
    function preparer() {
      var r = toile.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(options.tele ? 1.5 : 2, window.devicePixelRatio || 1); larg = toile.width = Math.round(r.width * dpr); haut = toile.height = Math.round(r.height * dpr);
      k = options.tele ? larg / largeurVue() : Math.max(larg / largeurVue(), Math.min(larg / 520, haut / 330)); sol = haut * (options.tele ? 0.8 : 0.79); fonds = {}; cam = null;
    }
    function fond(ep) { // une époque, peinte une fois pour toutes
      if (fonds[ep]) return fonds[ep]; var c = document.createElement('canvas'), q = Math.min(1, 1500 / (largeurVue() * k)); c.width = Math.ceil(largeurVue() * k * q); c.height = Math.ceil(haut * q); var x = c.getContext('2d'); x.scale(k * q, k * q); D.decor(x, ep, largeurVue(), haut / k, sol / k); return (fonds[ep] = c);
    }
    function charger(s) {
      S = s; if (!s.duel || !s.trame) { if (!s.duel) F = null; return; } F = s.fiche; L = F.L; C = couleurs(s.duel); inverse = !options.tele && s.moi && s.moi.camp === 1;
      if (manche !== s.manche + s.id) { manche = s.manche + s.id; cadres = []; base = null; corps = {}; partis = []; jets = []; tirs = []; eclats = []; coups = []; fuyards = []; vies = [1, 1]; montre = [-1, -1]; cam = null; recevoir(s.trame, true); }
    }
    function recevoir(t, muet) {
      if (t.raz) { cadres = []; base = null; manche = -1; return; } if (!S || !F || t.m !== S.manche) return;
      var ici = performance.now(), e = ici - t.t; if (base === null || Math.abs(e - base) > 600) { base = e; cadres = []; } else base = Math.min(e, base + 1.5);
      cadres.push(t); if (cadres.length > 12) cadres.shift(); if (!muet) (t.ev || []).forEach(evenement);
    }
    // Du camp et de la distance parcourue à la place dans la rue. Le téléphone du camp de droite retourne tout.
    function X(camp, p) { return MARGE + ((camp === 0) !== inverse ? p : L - p) * U; }
    function sens(camp) { return (camp === 0) !== inverse ? 1 : -1; }
    function dire2(t, x, y, c, n) { eclats.push({ t: performance.now(), texte: t, x: x, y: y, c: c, n: n || 24 }); }
    function etoiles(x, y, n, c) { var p = [], i; for (i = 0; i < n; i++) p.push([Math.random() * 6.28, 30 + Math.random() * 90]); eclats.push({ t: performance.now(), p: p, x: x, y: y, c: c }); if (eclats.length > 40) eclats.shift(); }
    var dernierBruit = 0;
    function bruit(l, forme) { var t = performance.now(); if (!(Son.actif && (options.tele || options.seul)) || t - dernierBruit < 70) return; dernierBruit = t; Son.jouer(l, forme); }
    function evenement(v) {
      var q = v[0], c = v[1], x, moi = S.moi ? S.moi.camp : -1;
      if (q === 'jet') jets.push({ t: performance.now(), c: c, n: v[2] });
      if (q === 'dehors') { var u = corps[v[2]]; x = X(c, v[5]); partis.push({ t: performance.now(), c: c, role: v[3], ep: v[4], x: x, g: v[2], s: 0.8 + Math.random() * 0.5 }); if (partis.length > 14) partis.shift(); delete corps[v[2]]; void u; etoiles(x, sol / k - 50, 7, OR); if (moi === 1 - c) dire2('+💰', x, sol / k - 110, OR, 22); bruit([[180 + Math.random() * 60, 0, 0.07], [90, 0.05, 0.12]], 'square'); }
      if (q === 'epoque') { x = X(c, -3); fondu[(c === 0) !== inverse ? 0 : 1] = performance.now(); etoiles(x, sol / k - 120, 26, '#ffffff'); secoue = performance.now() + 350; if (Son.actif && (options.tele || options.seul)) Son.jouer([[392, 0], [523, 0.1], [659, 0.2], [784, 0.3], [1047, 0.42, 0.7]]); if (moi === c) Effets.vibrer('bien'); }
      if (q === 'coup') { coups.push({ t: performance.now(), c: c, ep: v[2], f: v[3] / 100, g: Math.random() * 1e4 | 0 }); secoue = performance.now() + 1100; if ((Son.actif || !options.tele) && !Effets.cri('impact', 0.7) && Son.actif && (options.tele || options.seul)) Son.souffle(1, 500, 0.8); if (moi >= 0) Effets.vibrer(moi === c ? 'choc' : 'peine'); }
      if (q === 'tireuse') { x = X(c, -3.5); etoiles(x, sol / k - 230, 12, OR); bruit([[523, 0, 0.08], [784, 0.07, 0.15]]); }
      if (q === 'fin' && v[1] !== null) { secoue = performance.now() + 900; var boum = (Son.actif || !options.tele) && Effets.cri('explosion', 0.6); if (Son.actif && (options.tele || options.seul)) { if (!boum) Son.souffle(1.4, 500, 1); Son.jouer([[523, 0.5], [659, 0.65], [784, 0.8], [1047, 0.95, 0.9]]); } if (moi >= 0) Effets.vibrer(v[1] === moi ? 'fin' : 'rate'); }
      if (options.quand) options.quand(q, v);
    }
    function lire() { // les troupes à l'instant affiché
      var t = performance.now() - base - retard, m = cadres.length - 1, c = m; while (c > 0 && cadres[c].t > t) c--; var a = cadres[c], b = cadres[Math.min(m, c + 1)], u = a === b ? 0 : Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1))), par = {}; b.u.forEach(function (x) { par[x[0]] = x; });
      return { a: a, der: cadres[m], u: a.u.map(function (x) { var y = par[x[0]] || x; return { n: x[0], c: x[1], role: ROLES[x[2]], ep: x[3], p: (x[4] + (y[4] - x[4]) * u) / 10, pv: x[5], bouge: x[6], coups: x[7] }; }) };
    }
    function dessinerCoup(q, t, l) { // le coup de comptoir, à la façon de chaque époque
      var st = D.STYLES[q.ep], u = (t - q.t) / 1500, i, x, y, s = sol / k, W = largeurVue(), cible = 1 - q.c, zone = l.filter(function (x) { return x.c === cible; }).map(function (x) { return X(x.c, x.p); }); if (!zone.length) zone = [X(cible, 6)]; function r(n) { return Math.abs(Math.sin(n * 12.9898 + q.g) * 43758.5453) % 1; } g.lineCap = g.lineJoin = 'round';
      if (st === 'caverne') for (i = 0; i < 5; i++) { // un troupeau traverse la rue, dans la poussière
        var m = u * 1.45 - i * 0.085; if (m < 0 || m > 1.12) continue; x = X(q.c, -4 + m * (L + 8)); y = s + 8 + (i % 3) * 7; [0, 1, 2].forEach(function (j) { g.globalAlpha = 0.34; D.rond(g, x - sens(q.c) * (54 + j * 26), y - 12 - j * 7, 15 + j * 6); D.peint(g, '#d9c79a', 0); }); g.globalAlpha = 1; D.habitue(g, 'fut', q.ep, x, y - Math.abs(Math.sin(m * 30 + i)) * 12, 1.2, sens(q.c), { pas: t / 55 + i, bouge: true, frappe: 0.3 + 0.3 * Math.sin(t / 70 + i), couleur: C[q.c], graine: i, t: t / 1000 });
      }
      if (st === 'pirates') { // une lame de fond passe par-dessus le quai
        var f = -5 + u * 1.25 * (L + 10), h0 = 150 * Math.min(1, u * 5) * Math.min(1, Math.max(0, (1 - u) * 5)), z = sens(q.c); x = X(q.c, f); g.globalAlpha = 0.86; [[0, 1, '#0f5f7e'], [26, 0.8, '#1f8fa6'], [48, 0.58, '#5fc9c4']].forEach(function (v) { var a = x - z * v[0], b = h0 * v[1]; g.beginPath(); g.moveTo(a - z * 330, s + 26); g.quadraticCurveTo(a - z * 120, s - b * 0.5, a - z * 22, s - b); g.quadraticCurveTo(a + z * 52, s - b * 1.04, a + z * 42, s - b * 0.52); g.quadraticCurveTo(a + z * 6, s - b * 0.74, a + z * 10, s - b * 0.3); g.quadraticCurveTo(a + z * 20, s, a + z * 48, s + 26); g.closePath(); D.peint(g, v[2], v[1] === 1 ? 4 : 0); }); g.globalAlpha = 1;
        for (i = 0; i < 16; i++) { var e = i / 15; D.rond(g, x + z * (46 - e * 190 + Math.sin(t / 60 + i * 2) * 6), s - h0 * (0.98 - e * e * 0.7) + Math.cos(t / 70 + i) * 6, h0 / 150 * (12 - e * 6)); D.peint(g, '#f2fffb', 0); }
      }
      if (st === 'antique') for (i = 0; i < 16; i++) { var d = u * 2.1 - r(i) * 0.9, x = zone[i % zone.length] + (r(i + 40) - 0.5) * 150, y = -60 + d * (s + 60); if (d < 0) continue; if (d < 1) { g.save(); g.translate(x, y); g.rotate(d * 5 + i); g.scale(0.55, 0.55); g.beginPath(); g.moveTo(-8, -34); g.lineTo(8, -34); g.lineTo(8, -26); g.bezierCurveTo(26, -18, 20, 18, 4, 34); g.lineTo(-4, 34); g.bezierCurveTo(-20, 18, -26, -18, -8, -26); g.closePath(); D.peint(g, '#d9733c', 4); g.restore(); } else if (d < 1.4) { g.globalAlpha = (1.4 - d) / 0.4; for (var j = 0; j < 5; j++) { g.fillStyle = j % 2 ? '#d9733c' : '#8a2f6b'; D.rond(g, x + (j - 2) * 14 * (d - 0.6), s - 8 - Math.sin((d - 1) / 0.4 * 3.14) * 18, 6); g.fill(); } g.globalAlpha = 1; } }
      if (st === 'saloon') for (i = 0; i < 6; i++) { var v = u * 1.5 - i * 0.1; if (v < 0 || v > 1.15) continue; x = X(q.c, -2 + v * (L + 4)); y = s - 26 - Math.abs(Math.sin(v * 14 + i)) * 46; g.save(); g.translate(x, y); g.rotate(sens(q.c) * v * 22); D.rond(g, 0, 0, 25); D.peint(g, '#b06f35', 4); D.rond(g, 0, 0, 16); D.peint(g, '#d99a55', 3); D.ligne(g, [-15, 0, 15, 0], 3, '#6f3d18'); D.ligne(g, [0, -15, 0, 15], 3, '#6f3d18'); g.restore(); }
      if (st === 'disco') { g.globalAlpha = Math.max(0, Math.min(1, 3 - u * 3)) * 0.45; for (i = 0; i < 9; i++) { var a = W * (0.1 + i * 0.1) + Math.sin(t / 240 + i) * 70; D.poly(g, [W / 2, 40, a - 46, s + 30, a + 46, s + 30]); D.peint(g, ['#ff4f9a', '#4df3ff', '#ffd447'][i % 3], 0); } g.globalAlpha = 1; D.rond(g, W / 2, 44, 34); D.peint(g, '#dfe7f7', 4); for (i = 0; i < 12; i++) { g.fillStyle = ['#ff7fc4', '#8ef3ff', '#ffe08a'][(i + Math.floor(t / 90)) % 3]; g.fillRect(W / 2 - 24 + (i % 4) * 12.5, 24 + Math.floor(i / 4) * 13, 9, 9); } }
      if (st === 'orbital') { g.globalAlpha = Math.max(0, Math.min(0.55, (1 - u) * 1.4)); zone.forEach(function (z, i) { var e = g.createLinearGradient(0, s - 260, 0, s); e.addColorStop(0, 'rgba(77,243,255,0)'); e.addColorStop(1, i % 2 ? '#ff4fd8' : '#4df3ff'); g.fillStyle = e; g.fillRect(z - 34, s - 260, 68, 262); }); g.globalAlpha = 1; }
    }
    function dessiner(t) {
      if (!vivante) return; Pause.requestAnimationFrame(dessiner); t = performance.now(); var dt = Math.min(0.1, (t - (avant || t)) / 1000), i; avant = t; if (!S || !F || !cadres.length || S.phase === 'fin') return;
      if (!larg || Math.abs(toile.clientWidth * dpr - larg) > 2 || Math.abs(toile.clientHeight * dpr - haut) > 2) preparer(); if (!larg) return;
      var E = lire(), A = E.a, l = E.u, W = largeurVue(), s = sol / k, ts = t / 1000, gauche = inverse ? 1 : 0, eps = [A.c[gauche][1], A.c[1 - gauche][1]], front = (inverse ? -1 : 1) * A.f / 100, milieu = MARGE + L * U * (0.5 + front * 0.5);
      // la caméra
      var ox = 0, vue = larg / k; if (vue < W) { if (cam === null) cam = 0; var but = tire ? tire.x : milieu - vue / 2; but = Math.max(0, Math.min(W - vue, but)); cam += (but - cam) * (1 - Math.exp(-dt * (tire ? 18 : 2.2))); ox = -cam; }
      if (t < secoue) ox += (Math.random() - 0.5) * 9; g.setTransform(k, 0, 0, k, ox * k, 0); g.lineCap = 'butt'; g.lineJoin = 'round'; g.globalAlpha = 1;
      // les deux époques se partagent la rue ; la frontière suit la bagarre
      if (montre[0] < 0) montre = eps.slice(); var cote = [0, 1]; g.drawImage(fond(montre[0]), 0, 0, W, haut / k); if (montre[1] !== montre[0]) { var f1 = fond(montre[1]), q1 = f1.width / W, m0 = milieu - 60; for (i = 0; i < 12; i++) { g.globalAlpha = (i + 1) / 13; g.drawImage(f1, (m0 + i * 10) * q1, 0, 10 * q1, f1.height, m0 + i * 10, 0, 10.2, haut / k); } g.globalAlpha = 1; g.drawImage(f1, (m0 + 120) * q1, 0, (W - m0 - 120) * q1, f1.height, m0 + 120, 0, W - m0 - 120, haut / k); }
      cote.forEach(function (c) { if (montre[c] === eps[c]) return; var u = Math.min(1, (t - fondu[c]) / 900), f = fond(eps[c]), q = f.width / W, a = c ? milieu : 0, w = c ? W - milieu : milieu, r = w * u; g.drawImage(f, (c ? W - r : 0) * q, 0, Math.max(1, r * q), f.height, c ? W - r : 0, 0, r, haut / k); void a; if (u >= 1) montre[c] = eps[c]; else { g.fillStyle = '#fff'; g.globalAlpha = 1 - u; g.fillRect((c ? W - r : r) - 5, 0, 10, s); g.globalAlpha = 1; } });
      // à qui est la rue : une ligne au sol, à la couleur de chacun
      var cg = C[gauche], cd = C[1 - gauche], y0 = s + 13; g.globalAlpha = 0.85; g.fillStyle = cg; g.fillRect(MARGE - 10, y0, Math.max(0, milieu - MARGE + 10), 6); g.fillStyle = cd; g.fillRect(milieu, y0, Math.max(0, W - MARGE + 10 - milieu), 6); g.globalAlpha = 1; D.rond(g, milieu, y0 + 3, 8); D.peint(g, '#fff6e2', 3); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(W / 2 - 1.5, y0 - 3, 3, 12);
      // la zone neutre, hachurée au milieu : tant que personne n'en sort, aucun bar ne perd de clients. Au-delà, le côté envahi clignote.
      var zn = L * U * (A.n === undefined ? F.neutre : A.n / 1000) / 2, y1 = y0 + 13; if (!A.l && zn) { D.boite(g, W / 2 - zn, y1, zn * 2, 14, 7); D.peint(g, 'rgba(27,16,36,.72)', 0); g.save(); g.clip(); g.strokeStyle = 'rgba(255,246,226,.8)'; g.lineWidth = 5; for (i = -zn; i < zn + 14; i += 18) { g.beginPath(); g.moveTo(W / 2 + i, y1 + 14); g.lineTo(W / 2 + i + 14, y1); g.stroke(); } g.restore(); D.ligne(g, [W / 2 - zn, y0 - 8, W / 2 - zn, y1 + 16], 4, '#fff6e2'); D.ligne(g, [W / 2 + zn, y0 - 8, W / 2 + zn, y1 + 16], 4, '#fff6e2'); }
      if (A.z && S.phase === 'jeu') { var bord = W / 2 + (A.l ? 0 : zn), envahi = (A.z < 0) !== inverse; g.globalAlpha = 0.3 + 0.3 * Math.abs(Math.sin(t / 220)); g.fillStyle = ROUGE; g.fillRect(envahi ? MARGE - 10 : bord, y1, W - MARGE + 10 - bord, 14); g.globalAlpha = 1; }
      // les bars
      [0, 1].forEach(function (c) {
        var v = A.c[c][0] / 1000, x = X(c, -0.6), n = A.c[c][2]; if (v < vies[c] - 0.012 && fuyards.length < 24 && Math.random() < 0.2) fuyards.push({ t: t, c: c, x: x - sens(c) * 40, r: Math.random() }); vies[c] = v < vies[c] ? vies[c] + (v - vies[c]) * Math.min(1, dt * 1.5) : v; recul[c] = Math.max(0, recul[c] - dt * 5);
        var tomb = v <= 0; g.save(); if (tomb) { g.translate(0, 26); g.globalAlpha = 0.9; } D.bar(g, eps[(c === 0) !== inverse ? 0 : 1], x, s + 2, KB, sens(c), { couleur: C[c], vie: v, t: ts, toit: n, vise: vise[c], recul: recul[c], emoji: S.duel.camps[c].emoji }); g.restore();
        // la terrasse se vide : les clients filent derrière le bar
        var prof = (c === 0 ? -1 : 1) * A.z / 100; if (prof > 0 && S.phase === 'jeu' && !S.pause && Math.random() < dt * prof * 2.5 && fuyards.length < 24) fuyards.push({ t: t, c: c, x: x - sens(c) * 34, r: Math.random() });
      });
      g.font = '26' + police; g.textAlign = 'center'; g.textBaseline = 'middle'; fuyards = fuyards.filter(function (f) { return t - f.t < 1500; }); fuyards.forEach(function (f) { var u = (t - f.t) / 1500; g.globalAlpha = 1 - u * u; g.save(); g.translate(f.x - sens(f.c) * u * 190, s + 4 + f.r * 14 - Math.abs(Math.sin(u * 20)) * 7); g.scale(sens(f.c), 1); g.fillStyle = '#fff'; g.fillText(['🏃', '🏃‍♀️', '🚶'][Math.floor(f.r * 3)], 0, -12); g.restore(); g.globalAlpha = 1; });
      // la tournée en cours teinte la rue
      if (A.o) { var to = A.o[0]; if (to === 'mouille') { g.fillStyle = 'rgba(120,200,255,.45)'; for (i = 0; i < 12; i++) { g.beginPath(); g.ellipse(MARGE + 40 + i * L * U / 12, s + 6 + (i % 3) * 9, 34 + (i % 4) * 9, 5, 0, 0, 6.3); g.fill(); } } if (to === 'rouge') { g.fillStyle = 'rgba(255,60,40,' + (0.12 + 0.06 * Math.sin(t / 160)).toFixed(3) + ')'; g.fillRect(0, 0, W, haut / k); } if (to === 'pourboire') for (i = 0; i < 26; i++) { var z = (ts * 0.5 + i * 0.37) % 1; D.rond(g, (i * 97 + 30) % W, z * s, 5); D.peint(g, OR, 2); } if (to === 'happy') for (i = 0; i < 18; i++) { z = (ts * 0.35 + i * 0.29) % 1; g.fillStyle = 'rgba(255,246,200,.7)'; D.rond(g, (i * 131 + 60) % W, s - z * s, 3 + i % 4); g.fill(); } }
      // les troupes ; les derniers arrivés dessous
      var coup = coups.filter(function (q) { return t - q.t < 1500; }), chefs = [null, null]; coups = coup; l.forEach(function (u) { if (!chefs[u.c] || u.p > chefs[u.c].p) chefs[u.c] = u; });
      l.slice().sort(function (a, b) { return a.p - b.p; }).forEach(function (u) {
        var o = corps[u.n] || (corps[u.n] = { pas: Math.random() * 6, p: u.p, coups: u.coups, f: 0, ligne: u.n % 3, ne: t }), x = X(u.c, u.p), y = s + o.ligne * 5 - 2, dx = 0, incl = 0; o.pas += Math.abs(u.p - o.p) * 3.1; o.p = u.p;
        if (u.coups !== o.coups) { o.coups = u.coups; o.f = t; if (u.role === 'lanceur') { var a = chefs[1 - u.c], bx = a ? X(1 - u.c, a.p) : X(1 - u.c, -1); tirs.push({ t: t + 90, d: D.STYLES[u.ep] === 'orbital' ? 130 : 300, x0: x + sens(u.c) * 24, y0: y - 84, x1: bx, y1: s - 50, ep: u.ep, s: sens(u.c) }); if (tirs.length > 40) tirs.shift(); } else etoiles(x + sens(u.c) * 42, y - 52, 3, '#fff6c8'); bruit([[u.role === 'fut' ? 85 : 240, 0, 0.05]], 'triangle'); }
        var fr = o.f ? (t - o.f) / 320 : 1; fr = fr >= 1 ? 0 : fr < 0.35 ? fr / 0.35 : 1 - (fr - 0.35) / 0.65;
        coup.forEach(function (q) { if (q.c === u.c) return; var w = (t - q.t) / 1500; var st = D.STYLES[q.ep]; if (st === 'orbital') y -= Math.sin(Math.min(1, w * 1.4) * Math.PI) * 120; if (st === 'disco') { y -= Math.abs(Math.sin(t / 90 + u.n)) * 26; incl = Math.sin(t / 110 + u.n) * 0.35; } if (st !== 'orbital' && st !== 'disco') incl = -0.3 * Math.max(0, 1 - w * 1.3); });
        if (A.o && A.o[0] === 'mouille' && u.bouge) incl += Math.sin(t / 130 + u.n) * 0.14; var nait = Math.min(1, (t - o.ne) / 220); g.globalAlpha = 0.8; g.beginPath(); g.ellipse(x, s + o.ligne * 5 + 1, 27, 6.5, 0, 0, 6.3); g.fillStyle = C[u.c]; g.fill(); g.globalAlpha = 1; g.save(); g.translate(x + dx, y); g.rotate(incl * sens(u.c)); D.habitue(g, u.role, u.ep, 0, 0, KH * (0.4 + nait * 0.6), sens(u.c), { pas: o.pas, bouge: u.bouge && !S.pause, frappe: fr, couleur: C[u.c], graine: u.n, t: ts }); g.restore();
        if (u.pv < 100) { var hb = KH * (u.role === 'fut' ? 112 : u.role === 'videur' ? 138 : 120); D.boite(g, x - 21, y - hb, 42, 8, 4); D.peint(g, D.ENCRE, 0); g.fillStyle = u.pv < 35 ? ROUGE : C[u.c]; D.boite(g, x - 19.5, y - hb + 1.5, 39 * u.pv / 100, 5, 2.5); g.fill(); }
      });
      // mis dehors : une grande courbe, retour à l'envoyeur
      partis = partis.filter(function (q) { return t - q.t < 900; }); partis.forEach(function (q) { var u = (t - q.t) / 900; g.save(); g.globalAlpha = 1 - u * u * u; g.translate(q.x - sens(q.c) * u * 150 * q.s, s - Math.sin(u * 3.14) * 130 * q.s); g.rotate(-sens(q.c) * u * 7 * q.s); D.habitue(g, q.role, q.ep, 0, 30, 0.85, sens(q.c), { pas: t / 60, bouge: true, frappe: 0.9, couleur: C[q.c], graine: q.g, t: ts, sansOmbre: true }); g.restore(); });
      tirs = tirs.filter(function (q) { var u = (t - q.t) / q.d; if (u < 0) return true; if (u >= 1) { etoiles(q.x1, q.y1, 3, '#fff6c8'); return false; } D.projectile(g, q.ep, q.x0 + (q.x1 - q.x0) * u, q.y0 + (q.y1 - q.y0) * u - (D.STYLES[q.ep] === 'orbital' ? 0 : Math.sin(u * 3.14) * 46), 0.95, u * 9, q.s); return true; });
      // la tireuse : un jet de bière du toit jusqu'au premier de la file
      jets = jets.filter(function (q) { return t - q.t < 260; }); jets.forEach(function (q) { var c = q.c, cb = l.filter(function (u) { return u.n === q.n; })[0]; if (!cb) return; var to = D.TOIT[eps[(c === 0) !== inverse ? 0 : 1]], x0 = X(c, -0.6) + sens(c) * (to[0] + 26) * KB, y0 = s + (to[1] - 42) * KB, x1 = X(cb.c, cb.p), y1 = s - 50, u = (t - q.t) / 260; vise[c] = Math.max(0.05, Math.min(1.1, Math.atan2(y1 - y0, Math.abs(x1 - x0)))); if (u < 0.3) recul[c] = 1; g.lineCap = 'round'; g.globalAlpha = 1 - u * 0.7; [[11, D.ENCRE], [7, '#ffb42e'], [2.6, '#fff6c8']].forEach(function (e) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 12, x1, y1); g.lineWidth = e[0]; g.strokeStyle = e[1]; g.stroke(); }); [0, 1, 2].forEach(function (j) { D.rond(g, x1 + (j - 1) * 13, y1 - u * 22 + j * 4, 7 - u * 4); D.peint(g, '#fffaf0', 0); }); g.globalAlpha = 1; });
      coup.forEach(function (q) { dessinerCoup(q, t, l); });
      eclats = eclats.filter(function (e) { return t - e.t < (e.texte ? 900 : 420); }); eclats.forEach(function (e) { var u = (t - e.t) / (e.texte ? 900 : 420); g.globalAlpha = 1 - u; if (e.texte) { g.font = '800 ' + e.n + police; g.textAlign = 'center'; g.fillStyle = e.c; g.fillText(e.texte, e.x, e.y - u * 46); } else e.p.forEach(function (p) { var d = p[1] * Math.sqrt(u), x = e.x + Math.cos(p[0]) * d, y = e.y + Math.sin(p[0]) * d; g.fillStyle = e.c; g.fillRect(x - 3.5, y - 3.5, 7 * (1 - u) + 2, 7 * (1 - u) + 2); }); g.globalAlpha = 1; });
      // toute la rue d'un coup d'œil, en haut du téléphone
      if (vue < W) { g.setTransform(dpr, 0, 0, dpr, 0, 0); var lw = larg / dpr, x0 = 14, w0 = lw - 28; D.boite(g, 8, 7, lw - 16, 18, 9); D.peint(g, 'rgba(27,16,36,.78)', 0); g.fillStyle = 'rgba(255,255,255,.18)'; D.boite(g, x0 + w0 * cam / W, 9, w0 * vue / W, 14, 7); g.fill(); g.fillStyle = cg; D.boite(g, x0, 11, 9, 10, 2); g.fill(); g.fillStyle = cd; D.boite(g, x0 + w0 - 9, 11, 9, 10, 2); g.fill(); l.forEach(function (u) { D.rond(g, x0 + w0 * X(u.c, u.p) / W, 16, u.role === 'fut' || u.role === 'videur' ? 4.2 : 3.2); D.peint(g, C[u.c], 1.4, '#fff'); }); }
    }
    // Le doigt fait glisser la rue ; elle revient à la bagarre deux secondes après.
    if (!options.tele && window.PointerEvent) {
      var doigt = null, retour = null; toile.addEventListener('pointerdown', function (e) { doigt = { x: e.clientX, c: cam || 0 }; clearTimeout(retour); try { toile.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } }); toile.addEventListener('pointermove', function (e) { if (doigt) tire = { x: Math.max(0, doigt.c - (e.clientX - doigt.x) * dpr / k) }; });
      ['pointerup', 'pointercancel'].forEach(function (q) { toile.addEventListener(q, function () { doigt = null; clearTimeout(retour); retour = setTimeout(function () { tire = null; }, 2000); }); });
    }
    Pause.requestAnimationFrame(dessiner);
    return { el: toile, charger: charger, recevoir: recevoir, etat: function () { return cadres[cadres.length - 1] || null; }, couleurs: function () { return C; }, fin: function () { vivante = false; } };
  }
  // En plein duel, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance.
  function veilleur(lire) {
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- morceaux communs ----------
  function regle(couleur, grand) { // le triangle, en ligne : chacun bat le suivant
    function un(r) { return h('span', {}, vignette(r, 3, couleur, grand ? 150 : 84, grand ? 146 : 80), h('b', {}, NOMS[r])); }
    return h('div.cw-regle', {}, un('fetarde'), h('i', {}, 'bat ›'), un('lanceur'), h('i', {}, 'bat ›'), un('videur'), h('i', {}, 'bat ›'), un('fetarde'));
  }
  // Les duels sans limite de temps : ce qui les fait finir est annoncé à tous.
  var SANS_LIMITE = 'Sans limite de temps : le duel s’arrête quand un bar ferme.';
  var NUIT = { nuit: ['🌙 La nuit avance', 'La zone neutre rétrécit, les bars se vident plus vite'], deserte: ['🥱 Rue déserte', 'Les deux bars perdent des clients'] };
  function lecons() { return h('ul.cw-lecons', {}, [['🛢️', 'Le fût ne sait pas se battre, mais il défonce la porte d’en face.'], ['🏃', 'Au milieu, la zone hachurée ne coûte rien à personne. Si l’adversaire la dépasse, tes clients s’en vont. À zéro, ton bar ferme.'], ['⭐', 'La bagarre rapporte de la renommée, gagnée ou perdue. Change d’époque, ou garde-la pour un coup de comptoir.'], ['🍺', 'La tireuse du toit arrose ceux qui approchent.']].map(function (l) { return h('li', {}, h('span', {}, l[0]), h('div', {}, l[1])); })); }
  function campBarre(c, droite) { var i = h('i'), e = h('em'), n = h('b', {}), em = h('span'), sous = h('small'), el = h('div.cw-camp' + (droite ? '.droite' : ''), {}, i, em, n, e); return { el: el, maj: function (camp, couleur, vie, texte) { el.style.setProperty('--c', couleur); em.textContent = camp.emoji; n.textContent = camp.nom; if (texte) { sous.textContent = texte; n.appendChild(sous); } i.style.transform = 'scaleX(' + vie / 1000 + ')'; e.textContent = Math.ceil(vie / 10); el.classList.toggle('fuit', vie > 0 && vie < 250); } }; }
  function resultats(s) {
    var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[b.id].points - L[a.id].points || (L[a.id].role > L[b.id].role ? 1 : -1); }).map(function (j) { var l = L[j.id]; return h('li' + (l.ok ? '.gagne' : l.points ? '' : '.perd') + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.role === 'pari' ? '🎟️' : l.ok ? '👑' : '·'), jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.gain' + (l.points ? '.plus' : ''), {}, '+' + l.points, h('small', {}, 'total ' + j.pos))); }));
  }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('span.gain', {}, c.pos + ' pts')); }))); }
  function titreDuel(s) { return s.serieJeu ? (s.total > 1 ? 'Duel ' + s.manche + ', au meilleur des ' + s.total : 'Duel') : 'Duel ' + s.manche + ' sur ' + s.total; }
  function score(s) { return s.victoires && s.total > 1 ? s.victoires[0] + ' - ' + s.victoires[1] : 'VS'; }
  function parieurs(s, c) { return s.joueurs.filter(function (j) { return s.duel.paris[j.id] === c; }); }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, cle = null, carte = null, vues = {}, plein = null, secousse = null, annoncer = null, compte = null, signeB = '', signeF = '', signeT = '', voteFait = null, dernierVote = '', G = [campBarre(0), campBarre(1, true)];
    var bandeau = h('div.cw-annonce', { role: 'status' }), zone = h('div.cw-scene'), or = h('b.cw-or'), renom = h('b.cw-renom'), file = h('button.cw-file', { type: 'button', 'aria-label': 'Annuler la dernière commande', onclick: function () { geste({ x: 1 }); } }), caisse = h('div.cw-caisse', {}, or, renom, file), voile = h('div.cw-voile'), tribune = h('div.cw-tribune'), B = {}, sc = Scene({ seul: !live.teles, quand: quand });
    var cote = h('p.cw-cote'); zone.appendChild(sc.el); zone.appendChild(cote); zone.appendChild(bandeau);
    function toucher(e, f) { if (window.PointerEvent) e.addEventListener('pointerdown', function (x) { x.preventDefault(); f(); }); else e.addEventListener('click', f); e.addEventListener('keydown', function (x) { if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); f(); } }); return e; }
    var troupes = h('div.cw-troupes', {}, ROLES.map(function (r) { var b = B[r] = h('button', { type: 'button' }), q = b.prix = h('em'); b.image = h('span'); ajouter(b, [b.image, h('b', {}, NOMS[r]), h('small', {}, BAT[r]), q]); return toucher(b, function () { former(r); }); }));
    function bouton(nom, f) { var b = B[nom] = h('button', { type: 'button' }); b.jauge = h('s'); b.haut = h('b'); b.bas = h('small'); ajouter(b, [b.jauge, b.haut, b.bas]); return toucher(b, f); }
    var actions = h('div.cw-actions', {}, bouton('toit', function () { if (peut('toit')) { Effets.vibrer('touche'); geste({ d: 1 }); } }), bouton('epoque', function () { if (peut('epoque')) geste({ e: 1 }); }), bouton('coup', function () { if (peut('coup')) secouer(); }));
    var el = h('main.cw-tel', {}, h('div.cw-tete', {}, G[0].el, G[1].el, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), zone, caisse, troupes, actions, tribune, voile);
    function camp() { return S.moi ? S.moi.camp : -1; }
    function trame() { return sc.etat(); }
    function mien() { var t = trame(); return t && t.moi; }
    function peut(q) {
      var t = trame(), m = mien(), i = camp(); if (!m || S.phase !== 'jeu' || S.pause || secousse) return false; var e = S.fiche.epoques[t.c[i][1]];
      if (q === 'toit') return m.d !== null && m.o >= m.d; if (q === 'epoque') return !!e.suivante && m.r >= e.suivante; if (q === 'coup') return m.r >= e.coup && !m.w; return m.o >= m.p[ROLES.indexOf(q)] && m.q.length < S.fiche.file && m.n < S.fiche.max;
    }
    function former(r) { if (peut(r)) { Effets.vibrer('touche'); geste({ t: r }); } else { var m = mien(); if (m && S.phase === 'jeu' && !S.pause) proclamer(m.n >= S.fiche.max ? 'La rue est pleine' : m.q.length >= S.fiche.file ? 'Ta file est pleine' : 'Pas assez de pièces', '', 'court'); } }
    // Le coup de comptoir : plus on secoue le téléphone (ou plus on tapote), plus il fait mal.
    function secouer() {
      var n = 0, fin = false, jauge = h('i'), duree = 2400, but = Capteurs.actif ? 22 : 28; function un() { if (fin || Pause.actif()) return; n++; jauge.style.transform = 'scaleX(' + Math.min(1, n / but) + ')'; if (n % 3 === 0) Effets.vibrer(20); }
      secousse = h('div.cw-secousse', { role: 'button', 'aria-label': 'Tapote le plus vite possible' }, h('h1', {}, Capteurs.actif ? 'Secoue !' : 'Tapote !'), h('div', {}, jauge), h('b', {}, Capteurs.actif ? 'Ou tapote ici, le plus vite possible' : 'Le plus vite possible')); secousse.addEventListener(window.PointerEvent ? 'pointerdown' : 'click', function (e) { e.preventDefault(); un(); }); if (Capteurs.actif) Capteurs.secousse = un; el.appendChild(secousse); secousse.touche = un;
      secousse.m = Pause.setTimeout(function () { fin = true; var f = Math.min(1, n / but); finirSecousse(); geste({ c: f }); }, duree);
    }
    function finirSecousse() { if (!secousse) return; Pause.clearTimeout(secousse.m); Capteurs.secousse = null; secousse.remove(); secousse = null; }
    function proclamer(t, sous, ton) { clearTimeout(annoncer); remplir(bandeau, h('b' + (ton === 'chaud' ? '.chaud' : ''), {}, t, sous ? h('small', {}, sous) : null)); annoncer = setTimeout(function () { remplir(bandeau); }, ton === 'court' ? 900 : 2800); }
    function quand(q, v) {
      var i = camp(), d = S.duel; if (!d) return; var n = v[1] === 0 || v[1] === 1 ? d.camps[v[1]].nom : '';
      if (q === 'epoque') proclamer(i === v[1] ? 'Nouvelle époque !' : n + ' change d’époque', S.fiche.epoques[v[2]].nom, i >= 0 && i !== v[1] ? 'chaud' : '');
      if (q === 'coup') proclamer(S.fiche.epoques[v[2]].attaque + ' !', (i === v[1] ? 'Ta' : 'Sa') + ' puissance : ' + v[3] + ' %', i >= 0 && i !== v[1] ? 'chaud' : '');
      if (q === 'tournee') { var t = S.fiche.tournees[v[1]]; proclamer(t.icone + ' ' + t.nom, t.texte); }
      if (q === 'tardif') { proclamer('🔔 Dernière commande !', 'Plus de zone neutre, les bars se vident de plus en plus vite', 'chaud'); Effets.vibrer('alerte'); }
      if (NUIT[q]) { proclamer(NUIT[q][0], NUIT[q][1], 'chaud'); Effets.vibrer('alerte'); }
      if (q === 'vote' && i < 0) Effets.vibrer('alerte');
    }
    function peindre() { // tout ce qui bouge pendant le duel, dix fois par seconde
      var t = trame(), d = S.duel, i = camp(); if (!t || !d) return; var g = i === 1 ? 1 : 0, C = sc.couleurs(); G[0].maj(d.camps[g], C[g], t.c[g][0]); G[1].maj(d.camps[1 - g], C[1 - g], t.c[1 - g][0]);
      var m = t.moi; if (!m) { cote.textContent = signeT = ''; return voter(t); } var ep = t.c[i][1], e = S.fiche.epoques[ep], k = ep + C[i]; or.textContent = '💰 ' + m.o; renom.textContent = '⭐ ' + m.r;
      if (signeT !== k) { signeT = k; cote.style.color = C[i]; cote.textContent = i ? 'Ton bar est à droite ▶' : '◀ Ton bar est à gauche'; ROLES.forEach(function (r) { remplir(B[r].image, vignette(r, ep, C[i], 84, 72)); B[r].setAttribute('aria-label', NOMS[r] + ', ' + e.noms[r]); }); signeF = ''; }
      ROLES.forEach(function (r, q) { B[r].prix.textContent = m.p[q]; B[r].classList.toggle('non', !peut(r)); B[r].classList.toggle('rabais', !!(t.o && t.o[0] === 'happy')); });
      var f = m.q.join(); if (f !== signeF) { signeF = f; remplir(file, m.q.map(function (q, n) { return h('i', {}, vignette(ROLES[q], ep, C[i], 28, 34), n ? null : h('s')); })); } var av = file.querySelector('s'); if (av) av.style.height = m.a + '%';
      var n = t.c[i][2]; montrer('toit', m.d === null ? 'Tireuse au max' : n ? 'Tireuse ' + n + ' → ' + (n + 1) : 'Tireuse', m.d === null ? '🍺🍺🍺' : '💰 ' + m.d, m.d === null ? 1 : m.o / m.d, false);
      montrer('epoque', e.suivante ? 'Changer d’époque' : 'Dernière époque', e.suivante ? '⭐ ' + Math.min(m.r, e.suivante) + ' / ' + e.suivante : e.nom, e.suivante ? m.r / e.suivante : 1, peut('epoque')); montrer('coup', e.attaque, m.w ? 'dans ' + m.w + ' s' : '⭐ ' + e.coup, m.w ? 0 : m.r / e.coup, false);
    }
    function montrer(q, haut, bas, part, feu) { var b = B[q]; if (b.haut.textContent !== haut) b.haut.textContent = haut; if (b.bas.textContent !== bas) b.bas.textContent = bas; b.jauge.style.transform = 'scaleX(' + Math.max(0, Math.min(1, part)) + ')'; b.classList.toggle('plein-feu', feu); b.classList.toggle('non', !peut(q) && q !== 'toit' || q === 'toit' && !peut(q) && mien().d !== null); }
    function voter(t) { // le public choisit la prochaine tournée
      var k = t.v ? t.v.slice(0, 2).join() + voteFait : 'rien' + (t.o ? t.o[0] : ''); if (!t.v) voteFait = null; if (k === dernierVote) return; dernierVote = k; var d = S.duel, p = d.paris[moi.id];
      if (t.v) remplir(tribune, h('p', {}, h('b', {}, 'Que sert-on aux deux bars ?')), h('div.cw-choix', {}, [0, 1].map(function (c) { var o = S.fiche.tournees[t.v[c]]; return h('button' + (voteFait === c ? '.pris' : ''), { type: 'button', onclick: function () { voteFait = c; Effets.vibrer('touche'); geste({ vote: c }); } }, h('span', {}, o.icone), h('b', {}, o.nom), h('small', {}, o.texte)); })));
      else remplir(tribune, h('p', {}, S.moi ? p === undefined ? 'Tu regardes ce duel.' : 'Ton pari : ' + d.camps[p].nom + ', pour ' + pluriel(d.cotes[p], 'point') + '.' : 'Tu regardes la partie.'), t.o ? h('p.note', {}, S.fiche.tournees[t.o[0]].icone + ' ' + S.fiche.tournees[t.o[0]].texte) : h('p.note', {}, 'Bientôt, un vote : le public choisit la tournée.'), S.moi ? h('div.reactions', {}, Reactions.boutons()) : null);
    }
    function pret(t) { var j = joueurDe(S, moi.id); return !S.moi ? null : j && j.pret ? h('p.attente', {}, 'Prêt. On attend les autres.') : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (!Son.actif && !live.teles && S.hote === moi.id) Son.ouvrir(true); agir({ type: 'pret' }); } }, t); }
    function parier(d, c) { return h('button.secondaire' + (d.paris[moi.id] === c ? '.pris' : ''), { type: 'button', onclick: function () { Effets.vibrer('touche'); geste({ pari: c }); } }, d.paris[moi.id] === c ? 'Ton pari' : 'Parier', h('br'), pluriel(d.cotes[c], 'point')); }
    function outilsCarte() { return h('div.barre', {}, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')); }
    function couvrir() {
      var d = S.duel, i = camp(), j = joueurDe(S, moi.id);
      if (S.phase === 'annonce') { var o = i === 1 ? [1, 0] : [0, 1], col = couleurs(d);
        return h('div.cw-carte', {}, outilsCarte(), S.manche === 1 ? h('div.cw-affiche', { svg: D.affiche() }) : null, h('p.categorie', {}, titreDuel(S)), h('h1', {}, i >= 0 ? 'À toi de tenir le bar' : 'Qui va garder la rue ?'),
          h('div.cw-contre', {}, h('div', {}, jetonJoueur(d.camps[o[0]]), h('b', {}, d.camps[o[0]].nom), i < 0 && S.moi ? parier(d, 0) : null), h('strong', {}, i === 1 && S.victoires ? S.victoires[1] + ' - ' + S.victoires[0] : score(S)), h('div', {}, jetonJoueur(d.camps[o[1]]), h('b', {}, d.camps[o[1]].nom), i < 0 && S.moi ? parier(d, 1) : null)),
          i < 0 ? h('p.note', {}, 'Un pari perdu ne coûte ' + (S.options.corse ? 'aucun point, mais une pénalité.' : 'rien.') + ' La cote suit les chances de chacun. Pendant le duel, tu voteras les tournées.') : S.manche === 1 || j && j.bilan && j.bilan[1] < 2 ? [regle(col[i]), lecons()] : h('p', {}, S.parole), S.guerre.libre ? h('p.note', {}, SANS_LIMITE) : null, pret(i >= 0 ? 'Ouvrir le bar' : 'Je suis prêt')); }
      if (S.phase === 'bilan') { var r = S.resultat, l = r.lignes[moi.id]; return h('div.cw-carte', {}, outilsCarte(), h('p.categorie', {}, titreDuel(S) + (r.coulisses ? ', joué entre ordinateurs' : '')), h('h1', {}, l && l.role === 'duel' && r.gagnant !== null ? l.ok ? 'La rue est à toi !' : 'Ton bar a fermé' : r.titre), h('p', {}, r.sousTitre), offrir(), resultats(S), d.suivant ? h('p.note', {}, 'Ensuite : ' + d.suivant.join(' contre ') + '.') : null, pret(d.suivant ? 'Duel suivant' : 'Voir le podium')); }
      if (S.phase === 'fin') return h('div.cw-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall'));
      return null;
    }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + (joueurDe(S, o.cible) || { nom: 'quelqu’un' }).nom + '.');
      return h('div.don', {}, h('b', {}, '👑 Tu distribues une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('La partie', h('div', {}, regle('#ff6a4d'), lecons(), hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'bilan' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '. Gagne un duel pour revenir à ×1.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function situer() { var l = S.resultat && S.resultat.lignes[moi.id]; document.body.setAttribute('data-etat', S.phase === 'jeu' ? camp() >= 0 ? 'joue' : 'regarde' : l ? l.ok ? 'gagne' : l.points ? 'attend' : 'perd' : 'attend'); }
    function touche(e) { if (S.phase !== 'jeu' || camp() < 0 || e.repeat || document.querySelector('.feuille')) return; var c = e.key.toLowerCase(), n = ['1', '2', '3', '4'].indexOf(c); if (secousse) { if (c === ' ') { e.preventDefault(); secousse.touche(); } return; } if (n >= 0) former(ROLES[n]); else if (c === 't' && peut('toit')) geste({ d: 1 }); else if (c === 'e' && peut('epoque')) geste({ e: 1 }); else if (c === 'c' && peut('coup')) secouer(); }
    window.addEventListener('keydown', touche); function fige(e) { if (S.phase === 'jeu' && e.cancelable && !(e.target.closest && e.target.closest('.cw-voile, .voile'))) e.preventDefault(); } el.addEventListener('touchmove', fige, { passive: false });
    var garde = veilleur(function () { return S; });
    return { el: el, scene: sc, trame: function (t) { garde.vu(); sc.recevoir(t); if (!t.raz) peindre(); },
      fin: function () { sc.fin(); garde.fin(); clearTimeout(annoncer); finirSecousse(); if (compte) compte(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('keydown', touche); },
      maj: function (s, l) {
        S = s; if (l) live = l; sc.charger(s); el.classList.toggle('sans-limite', s.phase === 'jeu' && s.guerre.libre); var j = joueurDe(s, moi.id), q = s.phase + s.cle + camp() + (j && j.pret) + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase === 'annonce' ? s.duel.paris[moi.id] : s.phase === 'bilan' ? JSON.stringify([s.offre, s.joueurs.map(function (x) { return x.pos; })]) : '');
        if (q !== cle) { var haut = cle && cle.indexOf(s.phase + s.cle) === 0 ? voile.scrollTop : 0; cle = q; carte = couvrir(); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); voile.scrollTop = haut; if (s.phase !== 'jeu') finirSecousse(); dernierVote = ''; var joue = camp() >= 0; [caisse, troupes, actions].forEach(function (e) { e.style.display = joue ? '' : 'none'; }); tribune.style.display = joue ? 'none' : ''; }
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'Ouvert !', dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; }
        peindre(); trinquer(); situer();
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, cle = null, crie = null, compte = null, dit = h('p.dit'), voile = h('div.zone'), centre = h('div.cw-centre'), G = [campBarre(0), campBarre(1, true)], tableau = h('div.cw-tableau', {}, G[0].el, centre, G[1].el), zone = h('div.cw-scene'), signe = '';
    var sc = Scene({ tele: true, quand: function (q, v) {
      var d = S.duel; if (!d) return; var n = v[1] === 0 || v[1] === 1 ? d.camps[v[1]].nom : '', t = q === 'epoque' ? n + ' passe à l’époque « ' + S.fiche.epoques[v[2]].nom + ' »' : q === 'coup' ? n + ' : ' + S.fiche.epoques[v[2]].attaque + ' ! ' + v[3] + ' %' : q === 'fin' ? v[1] === null ? 'Égalité !' : d.camps[1 - v[1]].nom + ' ferme boutique !' : NUIT[q] ? NUIT[q][0] + ' : ' + NUIT[q][1].charAt(0).toLowerCase() + NUIT[q][1].slice(1) : null; if (!t) return;
      dit.textContent = t; clearTimeout(crie); crie = setTimeout(function () { dit.textContent = ''; }, 4000); if (S.options.voix && q !== 'coup') Voix.dire(t.replace(/[«»]|🌙|🥱/g, ''));
    } }); zone.appendChild(sc.el);
    function peindre() {
      var t = sc.etat(), d = S.duel; if (!t || !d) return; var C = sc.couleurs(); [0, 1].forEach(function (c) { G[c].maj(d.camps[c], C[c], t.c[c][0], S.fiche.epoques[t.c[c][1]].nom); });
      var k = t.v ? 'v' + t.v.slice(0, 4).join() : t.o ? 'o' + t.o[0] : t.l && S.phase === 'jeu' ? 'l' : ''; if (k !== signe) { signe = k; var o = t.o && S.fiche.tournees[t.o[0]];
        remplir(centre, t.v ? h('div.cw-vote', {}, h('b', {}, d.public ? 'Le public vote la tournée' : 'La Bête choisit la tournée'), h('div', {}, [0, 1].map(function (c) { var x = S.fiche.tournees[t.v[c]]; return h('div', {}, h('span', {}, x.icone), h('b', {}, x.nom), h('small', {}, x.texte), d.public ? h('b', {}, pluriel(t.v[2 + c], 'voix').replace('voixs', 'voix')) : null); }))) : o ? h('div.cw-tournee', {}, o.icone + ' ' + o.nom, h('small', {}, o.texte), h('i')) : k === 'l' ? h('div.cw-tournee', {}, '🔔 Dernière commande !', h('small', {}, 'Plus de zone neutre, les bars se vident de plus en plus vite')) : null); }
      var j = centre.querySelector('i'); if (j && t.o) j.style.transform = 'scaleX(' + t.o[1] / t.o[2] + ')';
    }
    function carte() {
      var d = S.duel; if (S.phase === 'annonce') { var C = couleurs(d); return h('div.scene', { style: '--f:' + OR }, h('p.categorie', {}, titreDuel(S)), h('div.cw-contre', {}, [0, 1].map(function (c) { return h('div', {}, jetonJoueur(d.camps[c]), h('b', {}, d.camps[c].nom), h('p.cw-parieurs', {}, parieurs(S, c).map(function (j) { return jetonJoueur(j); })), h('small', {}, 'pari juste : ' + pluriel(d.cotes[c], 'point'))); }).reduce(function (l, x, i) { return i ? l.concat([h('strong', {}, score(S)), x]) : [x]; }, [])), S.manche === 1 ? regle(C[0], true) : null, h('p.consigne', {}, S.manche === 1 ? 'Au-delà de la zone hachurée, les clients du bar envahi s’en vont. À zéro, il ferme.' : S.parole), S.guerre.libre ? h('p', {}, SANS_LIMITE) : null); }
      if (S.phase === 'bilan') return h('div.scene.bilan', { style: '--f:' + OR }, h('p.categorie', {}, titreDuel(S)), h('h1', {}, S.resultat.titre), h('p.consigne', {}, S.resultat.sousTitre), verres(S), resultats(S), d.suivant ? h('p', {}, 'Ensuite : ' + d.suivant.join(' contre ')) : null);
      if (S.phase === 'fin') return h('div.scene', { style: '--f:' + OR }, podium(S)); return null;
    }
    var garde = veilleur(function () { return S; });
    var el = h('div.tv.cw-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), dit, sablier()), zone, tableau, voile);
    return { el: el, scene: sc, trame: function (t) { garde.vu(); sc.recevoir(t); if (!t.raz) peindre(); }, fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); if (compte) compte(); },
      maj: function (s) {
        S = s; sc.charger(s); el.classList.toggle('sans-limite', s.phase === 'jeu' && s.guerre.libre); var q = s.phase + s.cle + (s.phase === 'annonce' ? JSON.stringify(s.duel.paris) : JSON.stringify([s.classement, s.verres])); if (q !== cle) { cle = q; remplir(voile, carte()); } tableau.style.display = s.duel && ['decompte', 'jeu', 'arret'].indexOf(s.phase) >= 0 ? '' : 'none';
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'Ouvert !', dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; } peindre();
      } };
  }

  // ---------- salle d'attente ----------
  var DUREES = [{ v: 'court', t: '2 min 40' }, { v: 'normal', t: '4 min' }, { v: 'long', t: '5 min 30' }, { v: 'libre', t: 'Sans limite' }];
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, n = s.joueurs.length, r = s.guerre, j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, n === 1 ? 'Seul, tu affrontes la Bête. Elle retient tes habitudes et s’y prépare.' : n === 2 ? 'Vous deux, face à face, au meilleur des manches.' : 'Un tournoi. Deux joueurs s’affrontent, les autres parient et votent les tournées. Tout le monde joue le même nombre de duels' + (n % 2 && r.passages === 1 ? ', et la Bête complète.' : '.')), j && j.bilan && j.bilan[1] ? h('p.note', {}, 'Tes duels jusqu’ici : ' + j.bilan[0] + ' gagné' + (j.bilan[0] > 1 ? 's' : '') + ' sur ' + j.bilan[1] + '.') : null,
      hote ? [n < 3 ? [h('label', {}, 'Au meilleur de'), rang([{ v: 1, t: '1 duel' }, { v: 3, t: '3 duels' }, { v: 5, t: '5 duels' }], r.manches, regler('manches'))] : [h('label', {}, 'Duels par joueur'), rang([{ v: 1, t: 'Un' }, { v: 2, t: 'Deux' }], r.passages, regler('passages'))], h('label', {}, 'Niveau des bars tenus par l’ordinateur'), rang([{ v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }, { v: 'adapte', t: 'S’adapte à vous' }], r.niveau, regler('niveau')), h('label', {}, 'Temps d’un duel'), rang(DUREES, r.libre ? 'libre' : s.options.duree, regler('duree'))] : null,
      r.libre ? h('p.note', {}, SANS_LIMITE + ' Passé 4 minutes, les dégâts aux bars montent peu à peu : compte 7 minutes en moyenne.') : hote ? null : h('p.note', {}, 'Temps d’un duel : ' + { court: '2 min 40', normal: '4 min', long: '5 min 30' }[s.options.duree] + ' au plus.'));
  }
  return { icone: '🍻', affiche: D.affiche, depart: 'Ouvrir les bars', sansDuree: true, trinque: 'Celui dont le bar ferme trinque. À trois et plus, le gagnant offre parfois une pénalité.', signature: function (s) { return [s.guerre, s.options.duree, s.joueurs.map(function (j) { return j.bilan; })]; }, etiquette: function (j, s) { return j.bot ? 'patron IA' : (j.bilan && j.bilan[1] ? j.bilan[0] + ' sur ' + j.bilan[1] + ' gagnés' : 'premier bar') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
