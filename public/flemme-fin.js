// À bas la Flemme !, la fin : sa mort en dix-sept secondes, ou la nuit où elle borde tout le monde.
// Sa mort est une blague : à force de bouger autour d'elle, elle y prend goût. Elle se lève, fait cinq sauts en étoile, et n'y survit pas.
var FlemmeFin = (function () {
  var G = FlemmeRegles, M = FlemmeModeles, U = M.U, borne = G.borne, doux = G.doux, alea = M.alea, DEMI = Math.PI / 2, DUREE = 17;
  // Les instants, en secondes. sauts : l'heure où elle décolle, puis celle du dernier atterrissage.
  var I = { tombe: 0.42, bouton: 1.45, leve: 2.35, sauts: [4.1, 4.9, 5.6, 6.2, 6.7, 7.15], gonfle: 7.35, boum: 8.95, titre: 10.6, tas: 11.6, pouf: 12.75, baille: 13.2, part: 14.75, large: 15.4 };
  var COMPTE = ['ET UN !', 'ET DEUX !', 'ET TROIS !', 'ET QUATRE !', 'ET CINQ !'];
  function mix(a, b, u) { return a + (b - a) * u; }

  // O : ce que la scène prête (voir outils() dans flemme-dessin.js).
  function Fin(O) {
    var D = O.D, elle = O.elle, A = O.heros, mode = '', h = 0, faits = {}, deb = [], boum = false, o = { coupe: false }, vue = '', po = { x: 0, y: 0, v: 0, e: 0, t: 0 }, ombre = 0;
    function liste() { return Object.keys(A).map(function (k) { return A[k]; }); }
    // Une seule fois, quand l'heure est venue.
    function a(cle, t, f) { if (h >= t && !faits[cle]) { faits[cle] = 1; f(); } }
    function dit(k, x) { O.quand(['mort', k, x || 0]); }

    // ---------- l'explosion ----------
    // Chaque morceau part de l'endroit où il était dans le canapé.
    var TYPES = [['coussin', 24, 0.55, 1], ['ressort', 9, 0.4, 1], ['piece', 24, 0.05, 0], ['chaussette', 9, 0.18, 1], ['telecommande', 5, 0.12, 1], ['popcorn', 38, 0.14, 2]], TISSU = ['#dd9d28', '#e8ac38', '#b9781b', '#ff7ac8', '#4fd0ff', '#7c3a63'], LAINE = ['#ff5a7a', '#4fd0ff', '#7de08a', '#ffd23f', '#b98aff', '#ffffff'];
    function eclater(vite) {
      boum = true; elle.g.visible = false; deb = []; var n = 0; TYPES.forEach(function (t) { var i, nb = O.q() > 1 ? t[1] : Math.ceil(t[1] * 0.6); for (i = 0; i < nb; i++) { var s = n++, bx = (alea(s) - 0.5) * 12, by = 7.5 + (alea(s + 50) - 0.5) * 8, bz = -3.2 + (alea(s + 90) - 0.5) * 3, l = Math.hypot(bx, by - 5, 3) || 1, f = 17 + alea(s + 130) * 24, k = t[0] === 'coussin' ? (i < 3 ? 1.9 : 0.75 + alea(s + 7) * 0.5) : 1.1; deb.push({ k: t[0], x: bx, y: by, z: bz, vx: bx / l * f * 1.25, vy: (by - 5) / l * f + 7, vz: (alea(s + 170) - 0.3) * f * 0.75, rx: alea(s + 3) * 6, ry: alea(s + 5) * 6, rz: alea(s + 9) * 6, wx: (alea(s + 11) - 0.5) * 16, wy: (alea(s + 13) - 0.5) * 12, wz: (alea(s + 15) - 0.5) * 16, s: k, r: t[2] * k, a: t[3], pose: 0, c: t[0] === 'coussin' ? TISSU[i % 6] : t[0] === 'chaussette' ? LAINE[i % 6] : null }); } });
      if (vite) { for (var j = 0; j < 260; j++) voler(1 / 60, true); return; }
      D.boule.visible = true; if (D.eclair) D.eclair.value = 1.5; O.secouer(1); O.onde(0, 5.4, -2, 30, '#fff0b0', 1); O.onde(0, 0.12, 4, 22, '#ffd23f'); O.plumer(0, 6, -2, 400, 26, { large: 9, vie: 7.5 }); O.fumee(0, 5.5, -3, 46, '#ffe2b4', 15, { taille: 4.2, vie: 1.5, o: 0.6 }); O.feux(0, 5.5, -2, 110, '#ffd070', 24, { taille: 0.6, vie: 1.1, lum: 2.6 }); O.feux(0, 5.5, -2, 60, 'fete', 20, { taille: 0.45, vie: 1.3 });
      liste().forEach(function (x, i) { x.vy = 12.5 + alea(i * 3) * 4; x.g0 = 30; x.y0 = Math.max(0.02, x.y0); x.vrille = 0; x.tours = i % 2 ? 1 : 0; x.recul = 0.01; x.dort = false; }); dit('boum');
    }
    function voler(dt, muet) {
      deb.forEach(function (d) {
        if (d.pose > 1) return; var fr = Math.exp(-dt * 1.1), y0 = d.y; d.vx *= fr; d.vz *= fr; d.vy = d.vy * Math.exp(-dt * 0.5) - 23 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.z < -10.8) { d.z = -10.8; d.vz = Math.abs(d.vz) * 0.4; } if (Math.abs(d.x) > 24) d.vx *= -0.3;
        var table = Math.abs(d.x) < 9.1 && d.z > 2.4 && d.z < 10.5 && y0 - d.r > -0.35, sol = table ? 0.08 : -3.76; if (d.y - d.r < sol) { d.y = sol + d.r; if (d.vy < -2.4) { if (!muet && d.vy < -7) { O.quand(['mort', 'tombe', d.k]); if (d.k === 'coussin') O.fumee(d.x, d.y, d.z, 1, '#ffe8c8', 1.5, { taille: 1.2, vie: 0.5 }); } d.vy *= -(d.k === 'ressort' ? 0.66 : 0.38); d.wx *= 0.5; d.wy *= 0.5; d.wz *= 0.5; } else { d.vy = 0; d.sol = 1; d.wx = d.wy = d.wz = 0; d.vx *= 0.86; d.vz *= 0.86; if (table && d.z > 5.4) d.vz += dt * 26; /* rien ne reste devant les héros */ else if (Math.abs(d.vx) + Math.abs(d.vz) < 0.2) d.pose++; } if (d.b === undefined) { d.b = d.a === 0 ? Math.round(d.rx / Math.PI) * Math.PI : Math.round((d.rx - DEMI) / Math.PI) * Math.PI + DEMI; d.bz = Math.round(d.rz / Math.PI) * Math.PI; } }
        d.ry += d.wy * dt; if (d.b !== undefined && d.a < 2) { var u = 1 - Math.exp(-dt * 9); d.rx += (d.b - d.rx) * u; d.rz += (d.bz - d.rz) * u; } else { d.rx += d.wx * dt; d.rz += d.wz * dt; }
      });
    }
    function dessinerDebris() { deb.forEach(function (d) { O.poser(d.k, d.x, d.y, d.z, d.rx, d.ry, d.rz, d.s, d.s, d.s, d.c); }); }
    // Le petit pouf qui reste. x, y : où il est ; ec : son écrasement.
    function pouf(dt, t) { var p = D.pouf; p.visible = true; po.e += (0 - po.e) * (1 - Math.exp(-dt * 7)); var s = 1.2 * (po.k === undefined ? 1 : po.k); p.position.set(po.x, 0.18 * s + po.y, po.z || 8.7); p.rotation.set(po.rx || 0, po.ry || 0, 0); p.scale.set(s * (1 + po.e * 0.5), s * (1 - po.e), s * (1 + po.e * 0.5)); }

    // ---------- sa mort ----------
    function mourir(dt, ph, t) {
      var V = elle.vise, L = liste(), i, u, k; ph.dos = true;
      if (!boum) {
        var saute = -1; for (i = 0; i < 5; i++) if (h >= I.sauts[i] && h < I.sauts[i + 1]) saute = i; V.x = V.z = V.lacet = V.rx = V.ry = V.rz = 0; V.y = 0; V.langue = 0; V.tremble = 0; V.ech = 1; V.bat = 8; V.sou = 0; V.ang = 0; V.poc = 0.3; V.m = 0.06; V.pau = 0.35; V.ax = 0; V.ay = -0.3; V.debout = h > I.leve + 0.35 ? 1 : 0; elle.ecart = elle.dy = 0; V.mains = [[-7.6, 4.9, 5, 0.2, 9], [7.6, 4.9, 5, -0.2, 9]];
        // Tout le monde retombe d'un bloc.
        if (h < I.tombe) L.forEach(function (x) { if (!x.chute) x.chute = Math.max(x.y0, 2.4); x.vy = 0; x.y0 = Math.max(0.01, x.chute * (1 - Math.pow(h / I.tombe, 2))); });
        a('tombe', I.tombe, function () { O.secouer(0.95); O.onde(0, 0.12, 6.5, 13, '#ffd23f'); O.onde(0, 0.12, 6.5, 8, '#ffffff'); O.fumee(0, 0.4, 6.5, 14, '#ffe8d0', 8, { taille: 1.6 }); elle.frapper(0, 1, 0, 1.6, 0); L.forEach(function (x) { x.y0 = x.vy = x.chute = 0; x.ecrase = 0.3; }); O.mot('BOUM !', 'gros', 0, 3.8, 7); dit('choc'); });
        // Plus rien. Puis un bouton saute.
        if (h < I.bouton) { V.pau = 0; V.sou = 1; V.m = h < I.tombe ? 0.4 : 0.1; V.tremble = h < I.tombe ? 1 : 0.12; U.uFissure.value = 0.7; } a('bouton', I.bouton, function () { O.point(0, 4.3, 1.4); deb.push({ k: 'piece', x: O.p.x, y: O.p.y, z: O.p.z + 0.3, vx: 3.4, vy: 9, vz: 7, rx: 0, ry: 0, rz: 0, wx: 13, wy: 0, wz: 9, s: 1.1, r: 0.06, a: 0, pose: 0, c: '#ffffff' }); elle.sau.v += 2; dit('bouton'); });
        if (h >= I.bouton && h < I.leve) { V.pau = 0.05; V.sou = 0.9; V.ay = -0.45; V.ax = 0.28; V.m = 0.14; }
        a('envie', I.leve, function () { O.bulle('Tiens… j’ai envie de bouger !', 1.75); dit('envie'); }); if (h >= I.leve) { V.pau = 0.05; V.sou = 0.9; V.m = h < I.leve + 1.5 ? 0.2 + 0.25 * Math.abs(Math.sin(h * 11)) : 0.35; V.ay = 0; V.poc = 0.05; V.ang = -0.2; V.bat = 7; } a('leve', I.leve + 0.4, function () { dit('leve'); O.secouer(0.3); O.fumee(0, -3, -1, 10, '#ffe2b4', 6, { taille: 2 }); }); if (h > I.leve + 0.35 && h < I.sauts[0]) V.mains = [[-9, 7.6, 2.4, 0.1, 6, 0.3], [9, 7.6, 2.4, -0.1, 6, 0.3]];
        // Cinq sauts en étoile, de plus en plus vite. À chaque retour, la table tremble et ses coutures lâchent un peu plus.
        if (saute >= 0) { u = (h - I.sauts[saute]) / (I.sauts[saute + 1] - I.sauts[saute]); k = Math.sin(u * Math.PI); elle.dy = k * (2.5 - saute * 0.15); elle.ecart = k; V.mains = [[mix(-9.4, -5.4, k), mix(2.2, 15.5, k), 1.6, 0.1, 22, mix(1.2, -1.4, k)], [mix(9.4, 5.4, k), mix(2.2, 15.5, k), 1.6, -0.1, 22, mix(1.2, -1.4, k)]]; V.m = 0.35 + 0.4 * k; V.langue = 0.35; V.ang = -0.5; V.pau = 0; V.rz = Math.sin(h * 7) * 0.05; U.uFissure.value = 0.3 + saute * 0.2; }
        for (i = 0; i < 5; i++) a('pose' + i, I.sauts[i + 1], pose(i));
        // Elle gonfle, elle rougeoie, elle comprend.
        if (h >= I.gonfle) { u = (h - I.gonfle) / (I.boum - I.gonfle); V.ech = 1 + 0.26 * u * u; V.tremble = 0.6 + u * 3; V.pau = 0; V.sou = 1.2; V.ang = -1; V.m = 0.22 + 0.5 * Math.abs(Math.sin(h * 13)) * (1 - u) + u * 0.5; V.ax = Math.sin(h * 23) * 0.3 * (1 - u); V.ay = 0; V.poc = 0; U.uFissure.value = 1 + u * 2.2; V.mains = [[-9 - u, 7 + Math.sin(h * 41) * 0.5, 2.4, 0.1, 14, 0.2], [9 + u, 7 + Math.cos(h * 43) * 0.5, 2.4, -0.1, 14, 0.2]]; O.secouer(0.15 + u * 0.45); if (dt && Math.random() < dt * (10 + u * 60)) { k = Math.random() * 6.28; O.feux(Math.cos(k) * 6.5, 7 + Math.sin(k) * 5, -1.5, 2, '#ffb050', 5, { vie: 0.5, taille: 0.4, lum: 2.4 }); O.plumer(Math.cos(k) * 6, 7 + Math.sin(k) * 4, -1.5, 1, 6); } } a('gonfle', I.gonfle, function () { O.bulle('Oh non… des endorphines !', 1.5); dit('gonfle'); });
        a('boum', I.boum, function () { eclater(); o.coupe = true; });
      } else {
        u = h - I.boum; elle.g.visible = false; if (D.eclair) D.eclair.value = Math.max(0, D.eclair.value - dtR * 5); D.boule.visible = u < 0.9; if (D.boule.visible) { D.boule.position.set(0, 5.8, -3); D.boule.scale.setScalar(mix(16, 40, Math.min(1, u * 1.6)) * Math.max(0, 1 - u / 0.9)); } L.forEach(function (x) { if (x.recul) x.recul = x.y0 > 0 ? 1.1 : 0; if (x.y0 > 0 && x.tours) x.vrille = Math.min(6.2832, x.vrille + dt * 7.4); else x.vrille = 0; });
        if (u > 1.75) { ph.joie = true; ph.face = true; ph.dos = false; } a('ouais', I.boum + 1.75, function () { dit('ouais'); }); a('titre', I.titre, function () { dit('titre'); });
        // Un tas de plumes remue. Il en sort un tout petit pouf, qui bâille, et qui s'en va.
        if (h > I.tas && h < I.pouf + 0.05) { k = doux((h - I.tas) / 0.7); u = h > I.pouf - 0.75 ? Math.sin(h * 40) * 0.07 : 0; for (i = 0; i < (O.q() > 1 ? 54 : 26); i++) { var an = alea(i * 3) * 6.28, r = Math.sqrt(alea(i * 5)) * 1.7; O.poser('plume', u + Math.cos(an) * r, (0.1 + (1.7 - r) * 0.55 * alea(i * 7)) * k, 8.7 + Math.sin(an) * r * 0.7, DEMI + (alea(i) - 0.5) * 1.3, an, alea(i * 11) * 3, 1.25 * k, undefined, undefined, i % 7 ? '#ffffff' : '#ffe2b0'); } }
        a('remue', I.pouf - 0.75, function () { dit('remue'); }); a('pouf', I.pouf, function () { po = { x: 0, y: 0, v: 9, e: -0.4, k: 1, z: 8.7 }; O.plumer(0, 0.8, 8.7, 34, 7, { haut: 6, vie: 4 }); O.feux(0, 0.8, 8.7, 14, '#ffe08a', 5); dit('pouf'); });
        if (h >= I.pouf) { if (po.v || po.y > 0) { po.v -= 34 * dt; po.y += po.v * dt; if (po.y <= 0) { po.y = 0; po.v = 0; po.e = 0.34; if (h > I.part) dit('boing'); } } if (h > I.baille && h < I.part - 0.15) { u = Math.sin(borne((h - I.baille) / 1.3, 0, 1) * Math.PI); po.e = -0.24 * u; po.rx = -0.3 * u; } else po.rx = 0; a('baille', I.baille, function () { O.bulle('…demain ?', 1.5, 'pouf'); dit('baille'); }); if (h > I.part) { po.ry = -Math.min(1.1, (h - I.part) * 5); if (!po.y && !po.v && po.x > -12) { po.v = 7.4; po.e = -0.2; } if (po.y > 0) po.x -= dt * 5.4; } pouf(dt, t); }
      }
      function pose(n) { return function () { O.secouer(0.55 + n * 0.09); O.onde(0, -3.7, -1.5, 14, '#ffc070'); O.onde(0, 0.1, 6, 8 + n, '#ffd23f'); O.fumee((n % 2 ? 1 : -1) * 4, -3.2, 0, 8, '#ffe2b4', 7, { taille: 2.1 }); elle.sau.v += 9; elle.tan.v -= 2; elle.frapper(0, 4 + n, -1, 0.7, n % 2 ? 1 : -1); O.mot(COMPTE[n], 'gros', n % 2 ? 9 : -9, 9.5, 1); L.forEach(function (x) { x.vy = 6.5 + n * 0.8; x.g0 = 46; x.y0 = Math.max(0.01, x.y0); }); O.plumer((alea(n) - 0.5) * 9, 9, -1, 12 + n * 5, 8); O.point((alea(n + 3) - 0.5) * 9, 5 + alea(n) * 4, 1); deb.push({ k: n % 2 ? 'ressort' : 'coussin', x: O.p.x, y: O.p.y, z: O.p.z, vx: (n % 2 ? 1 : -1) * (7 + n), vy: 12, vz: 3, rx: 0, ry: 0, rz: 0, wx: 9, wy: 4, wz: 7, s: 0.9, r: 0.5, a: 1, pose: 0, c: n % 2 ? null : '#dd9d28' }); dit('saut', n + 1); }; }
    }

    // ---------- ou bien elle gagne : elle borde tout le monde ----------
    function border(dt, ph) {
      var V = elle.vise, L = liste(), P = D.couvre.geometry.attributes.position, o1 = doux((h - 1.1) / 0.9), k = doux((h - 1.9) / 1.2), i, n, bas = 8.5 - 1.6 * (L[0] ? L[0].k : 1); V.x = V.z = V.lacet = V.ry = V.rz = V.y = V.debout = 0; V.tremble = 0; V.ech = 1; V.langue = 0; V.sou = 0.2; V.ang = -0.35; V.bat = 4; V.ax = 0; V.ay = -0.5; V.pau = 0.6 + 0.4 * doux((h - 5) / 1.2); V.poc = 0.6; V.m = h < 5 ? 0.12 + 0.1 * Math.sin(h * 4) : 0.14 + 0.12 * Math.sin(h * 1.7); V.rx = 0.05 + 0.04 * Math.sin(h * 1.7); ph.dodo = true;
      V.mains = h < 0.9 ? [[-6.5, 9.5, 5, 0.2, 5, -0.4], [6.5, 9.5, 5, -0.2, 5, -0.4]] : h < 4.4 ? [[-8.4, mix(13, 5.3, k), mix(7, 10.6, k), 0.15, 9, 0], [8.4, mix(13, 5.3, k), mix(7, 10.6, k), -0.15, 9, 0]] : [[-9.4, 4.9, 6, 0.4, 3], [9.4, 4.9, 6, -0.4, 3]]; a('berce', 0.7, function () { O.bulle('Chut… Voilà. On est si bien.', 2.6); O.quand(['dodo', 'berce']); }); a('borde', 1.2, function () { O.quand(['dodo', 'borde']); }); a('nuit', 5.2, function () { O.quand(['dodo', 'nuit']); });
      D.couvre.visible = h > 1.1; if (D.couvre.visible && (h < 9 || !faits.posee)) { faits.posee = h > 4; for (i = 0; i < P.count; i++) { var u = (i % 27) / 26 - 0.5, v = Math.floor(i / 27) / 14, x = u * 20.4, z = bas + v * 7.4, y = 0.14, b = 0; for (n = 0; n < L.length; n++) { var d = x - L[n].x; b = Math.max(b, Math.exp(-d * d * 1.9) * doux((z - bas + 0.25) / 0.5) * (1 - doux((z - 9.3) / 1.1)) * (1 + 0.1 * Math.sin(h * 1.7 + L[n].s * 9))); } y += b * 0.72 + Math.sin(x * 2.1 + z) * 0.03; if (Math.abs(x) > 9.2) y -= (Math.abs(x) - 9.2) * 1.8; if (z > 10.5) { y -= (z - 10.5) * 1.7; z = 10.5 + (z - 10.5) * 0.3; } var ya = 9.2 + Math.sin(v * 3.14) * 1.9 * o1 + Math.sin(v * 8 - h * 9 + u * 3) * 0.45 * (1 - k), za = mix(2.5, 5.4, o1) + v * 7.6 * o1; P.setXYZ(i, x * mix(0.72, 1, o1), mix(ya, y, k) + Math.sin(u * 9 + h * 6) * 0.22 * (1 - k), mix(za, z, k)); } P.needsUpdate = true; D.couvre.geometry.computeVertexNormals(); }
      if (dt && h > 3 && Math.random() < dt * 1.5 && L.length) { var q = L[Math.floor(Math.random() * L.length)]; O.mot('z', 'zzz', q.tx + 0.4, q.ty + 0.9, q.tz); } if (dt && h > 5.4 && Math.random() < dt * 0.8) O.mot('Z', 'zzz', 1, 7, 0);
    }

    var dtR = 0; o.heros = function (x) { A = x; };
    // Une phase commence. Un écran qui arrive en retard prend le film en marche.
    o.debut = function (phase, s) {
      faits = {}; vue = '';
      if (phase === 'mort') { o.ranger(); mode = 'mort'; h = s.reste ? Math.max(0, DUREE - s.reste / 1000) : 0; if (h < 0.7) h = 0; else { ['tombe', 'bouton', 'envie', 'leve'].forEach(function (k, i) { if (h > [I.tombe, I.bouton, I.leve, I.leve + 0.4][i]) faits[k] = 1; }); for (var i = 0; i < 5; i++) if (h > I.sauts[i + 1]) faits['pose' + i] = 1; if (h > I.boum) { faits.gonfle = faits.boum = 1; eclater(true); if (h > I.boum + 1.75) faits.ouais = 1; } } }
      if (phase === 'dodo') { o.ranger(); mode = 'dodo'; h = s.reste ? Math.max(0, 8 - s.reste / 1000) : 0; if (h < 0.7) h = 0; else ['berce', 'borde', 'nuit'].forEach(function (k, i) { if (h > [1, 1.5, 5.5][i]) faits[k] = 1; }); }
      if (phase === 'fin') { if (s.vaincue) { if (mode !== 'mort' || !boum) { o.ranger(); mode = 'mort'; eclater(true); } h = Math.max(h, 40); ['ouais', 'titre', 'remue', 'pouf', 'baille'].forEach(function (k) { faits[k] = 1; }); po = { x: -7.4, y: 0, v: 0, e: 0, k: 1, z: 8.9, ry: 0.35 }; } else { if (mode !== 'dodo') { o.ranger(); mode = 'dodo'; h = 12; } O.bulle(); faits.berce = faits.borde = faits.nuit = 1; } }
    };
    o.ranger = function () { mode = ''; h = 0; boum = false; deb = []; po = { x: 0, y: 0, v: 0, e: 0, z: 8.7 }; elle.g.visible = true; elle.ecart = elle.dy = 0; elle.vise.debout = 0; elle.vise.ech = 1; D.pouf.visible = D.couvre.visible = false; if (D.eclair) D.eclair.value = 0; liste().forEach(function (x) { x.vrille = x.recul = 0; }); };
    // Au ralenti juste après l'explosion : tout reste suspendu en l'air pendant que la caméra tourne autour. Le film, lui, dure toujours dix-sept secondes.
    o.lenteur = function (dt) { dtR = dt; h += dt; var u = h - I.boum; return mode !== 'mort' || !boum || u > 1.7 ? 1 : u < 0.15 ? 1 : u < 1.15 ? 0.09 : mix(0.09, 1, doux((u - 1.15) / 0.55)); };
    o.evenement = function (v) { if (v[0] !== 'plumes') return false; var x = A[v[1]]; if (x && boum) { O.plumer(x.x, x.y + 2.4, x.z, 2 + v[2] * 2, 5, { haut: 9, vie: 4 }); if (!x.y0) { x.vy = 8; x.g0 = 40; x.y0 = 0.01; } } return true; };
    o.animer = function (dt, ph, t) { if (mode === 'dodo') return border(dt, ph); if (mode !== 'mort') return; if (h >= 40) { if (!boum) eclater(true); ph.joie = ph.face = true; elle.g.visible = false; po.e = Math.sin(t * 2.2) * 0.05; pouf(dt, t); if (dt && Math.random() < dt * 9) O.plumer((Math.random() - 0.5) * 20, 11, 2 + Math.random() * 6, 1, 1, { vie: 6 }); } else mourir(dt, ph, t); voler(dt); dessinerDebris(); };
    o.cache = function () { return false; };
    o.noms = function () { return h > (mode === 'dodo' ? 3.4 : I.large + 0.4); };
    o.etat = function () { return [mode, h, boum]; };
    // [x, y, z, cible, angle, vitesse]
    o.camera = function (t, ph) {
      function plan(n, l) { if (vue !== n) { vue = n; o.coupe = n === 'gros' || n === 'arret' || n === 'petit'; } return l; }
      if (mode === 'dodo') return h < 5 ? [0, 8.6, 25, 0, 3.8, 0, 39, 2] : [0, 6.6, 21 + Math.min(4, (h - 5) * 0.5), 0, 2.9, 0, 39, 1]; if (h >= 40) return [0, 6.4, 25.5, 0, 3.3, 1, 38, 2];
      if (h < I.bouton - 0.25) return plan('sol', [5.6, 2.5, 21, 0, 3.7, 0, 42, 5]); if (h < I.leve + 0.1) return plan('gros', [1.2, 5.4, 14.5, 0.1, 4.6, -3, 34, 1]); if (h < I.sauts[0] - 0.1) return plan('leve', [-3.4, 3, 28, 0, 6.8, -2, 43, 3.4]); if (h < I.gonfle) return plan('etoile', [0, 5.4, 32, 0, 6.6, -2, 42, 3]); if (h < I.boum) { var g = (h - I.gonfle) / (I.boum - I.gonfle); return plan('gonfle', [0, 7.4, 31 - 9 * g, 0, 8.2, -3, 41 - 5 * g, 6]); }
      var u = h - I.boum; if (u < 1.75) { var an = mix(-0.7, 0.42, doux(u / 1.75)); return plan('arret', [Math.sin(an) * 25, 4.6 + u, 1 + Math.cos(an) * 25, 0, 6.6 - u * 1.2, 0, 47, 14]); } if (h < I.tas + 0.3) return plan('joie', [0, 6.2, 25, 0, 4.2, 2, 41, 2.4]); if (h < I.large) return plan('petit', [0.5 + po.x * 0.5, 2.7, 19 - Math.min(2, (h - I.tas) * 0.6), po.x * 0.55, 1.45, 7, 31, 5]); return plan('large', [0, 6.4, 25.5, 0, 3.3, 1, 38, 1.8]);
    };
    o.coupe = false; return o;
  }
  return { Fin: Fin, I: I, DUREE: DUREE };
})();
