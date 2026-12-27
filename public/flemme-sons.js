// À bas la Flemme ! Les bruits, tous fabriqués à la volée : le chœur de la table, le câble qui siffle, la voix molle du canapé,
// et une musique qui bat au rythme des gestes. Elle accélère avec le câble, et s'enrichit quand toute la table tombe juste.
var FlemmeSons = (function () {
  var G = FlemmeRegles, borne = G.borne, dernier = {}, faits = {}, gestes = {}, ondes = null;
  var doux = 1; // sans télé, le téléphone joue et écoute à la fois : il baisse d'un ton pendant qu'on crie, pour ne pas couvrir la voix
  // Les bouches : trois résonances par voyelle, en hertz.
  var BOUCHE = { ou: [310, 760, 2300], o: [430, 860, 2450], a: [740, 1250, 2600], i: [290, 2200, 3000], e: [420, 1900, 2600], ai: [560, 1750, 2500] };
  var CHOEUR = [131, 165, 196, 262, 330], ACCORDS = [[-12, -9, -5], [-16, -12, -9], [-9, -5, -2], [-14, -10, -7]]; // la mineur, fa, do, sol
  function pret() { return !!Son.actif && Son.reveiller() && !!Son.sortie; }
  function la() { return Son.ctx.currentTime; }
  function rare(q, ms) { var t = performance.now(); if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
  function hz(n) { return 220 * Math.pow(2, n / 12); }

  // ---------- les outils ----------
  // Une enveloppe [[instant, volume]…], reliée à la sortie, placée à gauche ou à droite.
  function voie(t, points, pan) {
    var c = Son.ctx, g = c.createGain(), s = g; g.gain.setValueAtTime(0.0001, t); points.forEach(function (p) { g.gain.linearRampToValueAtTime(Math.max(0.0001, p[1] * doux), t + p[0]); });
    if (pan && c.createStereoPanner) { s = c.createStereoPanner(); s.pan.value = pan; g.connect(s); } s.connect(Son.sortie); return g;
  }
  function bruit() { if (ondes) return ondes; var c = Son.ctx, n = c.sampleRate * 2, d, i; ondes = c.createBuffer(1, n, c.sampleRate); d = ondes.getChannelData(0); for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return ondes; }
  // Un souffle : du bruit dans un filtre qui se promène. f : [[instant, hertz]…].
  function souffle(t, points, f, q, type, pan) {
    var c = Son.ctx, s = c.createBufferSource(), x = c.createBiquadFilter(), fin = points[points.length - 1][0]; s.buffer = bruit(); s.loop = true; x.type = type || 'bandpass'; x.Q.value = q || 0.8; x.frequency.setValueAtTime(f[0][1], t + f[0][0]);
    f.slice(1).forEach(function (p) { x.frequency.exponentialRampToValueAtTime(p[1], t + p[0]); }); s.connect(x); x.connect(voie(t, points, pan)); s.start(t, Math.random()); s.stop(t + fin + 0.03);
  }
  function ton(t, f0, f1, duree, v, forme, pan, attaque) {
    var o = Son.ctx.createOscillator(); o.type = forme || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + duree); o.connect(voie(t, [[attaque || 0.006, v], [duree * 0.4, v * 0.45], [duree, 0.0001]], pan)); o.start(t); o.stop(t + duree + 0.03);
  }
  // Une bouche qui chante, d'une voyelle à l'autre. L : les hauteurs, une par gorge. p : la pente de la voix.
  function chanter(t, duree, L, de, vers, v, p, pan) {
    var c = Son.ctx, g = voie(t, [[0.03, v], [duree * 0.7, v * 0.85], [duree, 0.0001]], pan), pre = c.createGain(); pre.gain.value = 1 / Math.sqrt(L.length);
    BOUCHE[de].forEach(function (f, i) { var x = c.createBiquadFilter(), k = c.createGain(); x.type = 'bandpass'; x.Q.value = [5, 8, 9][i]; x.frequency.setValueAtTime(f, t); x.frequency.linearRampToValueAtTime(BOUCHE[vers || de][i], t + duree * 0.6); k.gain.value = [2.6, 1.7, 0.8][i]; pre.connect(x); x.connect(k); k.connect(g); });
    L.forEach(function (f) { var o = c.createOscillator(), h0 = f * (0.985 + Math.random() * 0.03); o.type = 'sawtooth'; o.frequency.setValueAtTime(h0 * 0.94, t); o.frequency.linearRampToValueAtTime(h0, t + 0.05); o.frequency.linearRampToValueAtTime(h0 * (p || 0.94), t + duree); o.connect(pre); o.start(t + Math.random() * 0.02); o.stop(t + duree + 0.04); });
  }
  function tambour(t, v, haut) { ton(t, haut || 165, 50, 0.42, v, 'sine', 0, 0.003); ton(t, 330, 110, 0.09, v * 0.4, 'triangle', 0, 0.002); souffle(t, [[0.002, v * 0.5], [0.05, 0.0001]], [[0, 1500], [0.05, 500]], 0.6); }

  // ---------- ce que chante la table ----------
  function hou(t, v) { souffle(t, [[0.02, 0.1 * v], [0.09, 0.0001]], [[0, 900], [0.09, 1300]], 0.7); chanter(t + 0.03, 0.34, CHOEUR, 'ou', 'ou', 0.36 * v, 0.86); }
  function oh(t, d, v) { chanter(t, d, CHOEUR.slice(0, 4), 'o', 'o', 0.15 * v, 1.12); }
  function hisse(t, v) { souffle(t, [[0.015, 0.08 * v], [0.05, 0.0001]], [[0, 1600], [0.05, 2200]], 0.7); chanter(t + 0.02, 0.17, CHOEUR.map(function (f) { return f * 1.19; }), 'i', 'i', 0.36 * v, 1); souffle(t + 0.16, [[0.03, 0.16 * v], [0.24, 0.0001]], [[0, 6200], [0.24, 5000]], 1.2); }
  function ouais(t, v) { chanter(t, 0.75, CHOEUR.concat([392, 440]), 'ou', 'ai', 0.4 * v, 1.06); souffle(t + 0.1, [[0.2, 0.06 * v], [1.5, 0.0001]], [[0, 1400], [1.5, 2200]], 0.5); for (var i = 0; i < 9; i++) souffle(t + 0.35 + i * 0.11 + Math.random() * 0.06, [[0.004, 0.07 * v], [0.05, 0.0001]], [[0, 1700], [0.05, 1300]], 1, 'bandpass', Math.random() * 1.6 - 0.8); }

  // ---------- la voix de la Flemme : des syllabes molles, une par voyelle écrite ----------
  function parler(texte, v, petit) {
    if (!pret()) return; var t = la() + 0.05, l = String(texte).toLowerCase().match(/[aeiouyàâéèêëîïôùûœ]+|[.…,?!]/g) || [], f = petit ? 330 : 104, VO = ['o', 'ou', 'a', 'e', 'o', 'ai'], reste = l.filter(function (x) { return !/[.…,?!]/.test(x); }).length, i = 0;
    l.slice(0, 26).forEach(function (x) {
      if (/[.…,?!]/.test(x)) { t += x === '…' ? 0.24 : 0.1; return; } i++; var d = 0.12 + Math.random() * 0.06 + (i === reste ? 0.16 : 0), h = f * (1 + 0.16 * Math.sin(i * 1.9)) * (i === reste ? 0.86 : 1), k = VO[(x.charCodeAt(0) + i) % VO.length];
      chanter(t, d, petit ? [h] : [h, h * 1.503], k, VO[(i * 5) % VO.length], v || 0.22, 0.9); t += d * 0.92;
    });
  }
  function gemir(t, v, haut) { chanter(t, 0.55, [haut || 150, (haut || 150) * 1.26], 'a', 'ou', 0.42 * v, 0.55); }

  // ---------- la musique des gestes ----------
  // Entre deux temps, l'intervalle se partage en deux, quatre ou huit. Plus la table enchaîne les temps justes, plus il y a d'instruments.
  // musique : son volume, celui que l'hôte a choisi (0 : aucune). Les repères des gestes, eux, s'entendent toujours.
  function battre(e, b, heure, serie, musique) {
    if (!pret()) return; var T = b[3] / 1000, t = b[1] / 1000, n = T > 1.1 ? 8 : T > 0.5 ? 4 : 2, ici = la(), A = ACCORDS[b[0] % 4], k, a, q, v = b[4] ? 0.6 : 1;
    function une(cle, r, f) { cle = b[0] + '/' + cle; if (r > 0.3 || faits[cle]) return; faits[cle] = 1; if (r > -0.06) f(ici + Math.max(0.005, r)); }
    if (e === 'corde') { une('v', t - heure - 0.2, function (x) { souffle(x, [[0.16, 0.2 * v], [0.34, 0.0001]], [[0, 420], [0.2, 1500], [0.34, 600]], 1.4); }); une('c', t - heure, function (x) { souffle(x, [[0.002, 0.42 * v], [0.05, 0.0001]], [[0, 2600], [0.05, 1200]], 0.7); ton(x, 190, 90, 0.1, 0.3 * v, 'square'); }); }
    if (e === 'rideau') { une('o', t - heure - Math.min(1.15, T * 0.5), function (x) { oh(x, Math.min(1.05, T * 0.46), v); }); une('h', t - heure - 0.02, function (x) { hisse(x, v); tambour(x, 0.5 * v, 140); }); }
    if (e === 'hou') une('t', t - heure, function (x) { tambour(x, 0.6 * v); });
    if (e === 'oreillers') { a = b[2] === 1 ? -0.7 : 0.7; une('l', t - heure - 1.45, function (x) { souffle(x, [[0.08, 0.12 * v], [0.3, 0.0001]], [[0, 500], [0.12, 1500], [0.3, 700]], 1.1, 'bandpass', a); }); une('p', t - heure, function (x) { ton(x, b[2] === 1 ? 392 : 523, b[2] === 1 ? 392 : 523, 0.11, 0.2 * v, 'triangle', a); }); }
    if (!musique || T > 3) return;
    for (k = 0; k < n; k++) { q = k / n; a = t - T + T * (k + 1) / n - heure; une('m' + k, a, (function (k2) { return function (x) {
      var u = musique, fin = k2 === n - 1, moitie = k2 === n / 2 - 1, basse = hz(A[0] + (k2 % 2 ? 0 : 12)); ton(x, basse, basse, 0.16, (fin ? 0.2 : 0.13) * u, 'triangle'); if (fin && e !== 'hou' && e !== 'rideau') tambour(x, 0.34 * u); if (moitie && T > 0.5) souffle(x, [[0.003, 0.16 * u], [0.12, 0.0001]], [[0, 2100], [0.12, 1500]], 0.7);
      if (serie > 1) souffle(x, [[0.002, 0.05 * u], [0.035, 0.0001]], [[0, 8200], [0.035, 7800]], 0.8, 'highpass'); if (fin && serie > 0) A.forEach(function (d) { ton(x, hz(d + 12), hz(d + 12), 0.24, 0.05 * u, 'sawtooth'); }); if (serie > 3) ton(x, hz(A[(k2 * 2) % 3] + 12 + (k2 % 4 === 3 ? 12 : 0)), hz(A[(k2 * 2) % 3] + 12 + (k2 % 4 === 3 ? 12 : 0)), 0.13, 0.055 * u, 'square', k2 % 2 ? 0.3 : -0.3); }; })(k)); }
  }
  // À appeler souvent : ce qui doit sonner dans le prochain quart de seconde. T : la dernière trame, heure : celle que montre l'image.
  function suivre(e, T, heure, musique) {
    if (!T) return; var serie = e === 'corde' ? T.x[2] : suivre.serie || 0; if (['corde', 'rideau', 'hou', 'oreillers'].indexOf(e) >= 0) { T.b.forEach(function (b) { battre(e, b, heure, serie, e === 'corde' && T.x[0] ? 0 : +musique || 0); }); if (Object.keys(faits).length > 900) faits = {}; }
    if (e === 'gant' && T.x[0] === 1) { var n = 0; T.j.forEach(function (j, i) { var d = gestes[i] === undefined ? 0 : (j[0] - gestes[i] + 1000) % 1000; gestes[i] = j[0]; if (d < 400) n += d; }); if (n && rare('pompe', 55) && pret()) { var x = T.x[2] / 100, t = la(); souffle(t, [[0.012, 0.13], [0.075, 0.0001]], [[0, 500 + 1100 * x], [0.075, 900 + 1900 * x]], 2.2); if (x > 0.45) ton(t, 150 + 260 * x, 170 + 300 * x, 0.07, 0.05 * x, 'triangle'); } } else gestes = {};
  }
  suivre.raz = function () { faits = {}; gestes = {}; suivre.serie = 0; };
  // La berceuse de Brahms (1868), à la boîte à musique : elle ne joue que si l'on perd.
  function berceuse() { var t = la() + 0.2, u = 0.33; '4:1 4:1 7:3 .:1 4:1 4:1 7:3 .:1 4:1 7:1 12:2 11:2 9:2 9:2 7:2 2:1 4:1 5:2 2:2 2:1 4:1 5:3'.split(' ').forEach(function (x) { var y = x.split(':'), d = +y[1] * u; if (y[0] !== '.') { ton(t, hz(+y[0] + 3), hz(+y[0] + 3), 0.9, 0.12, 'triangle'); ton(t, hz(+y[0] + 15), hz(+y[0] + 15), 0.5, 0.035, 'sine'); } t += d; }); }
  function fanfare(t, l, v) { l.forEach(function (n) { [0, 4, 7].forEach(function (a, i) { ton(t + n[1], hz(n[0] + a - (i ? 12 : 0)), hz(n[0] + a - (i ? 12 : 0)), n[2], (i ? 0.05 : 0.1) * v, 'sawtooth'); }); }); }

  // ---------- un événement, un bruit ----------
  // n : combien de joueurs. moi : l'identifiant du joueur sur un téléphone, rien sur la télé.
  function evenement(v, n, moi) {
    var q = v[0], mien = moi === undefined || v[1] === moi, x, i; if (q === 'dit') { parler(v[1], /demain/.test(v[1]) ? 0.16 : 0.2, /demain/.test(v[1])); return; } if (!pret()) return; var t = la() + 0.005; suivre.serie = suivre.serie || 0;
    if (q === 'essai' && rare('essai' + v[1], 60)) ton(t, 392 + (v[1] * 97 % 5) * 65, 523 + (v[1] * 97 % 5) * 65, 0.12, 0.13, 'triangle');
    if (q === 'dort') { ton(t, 392, 196, 0.7, 0.14, 'triangle'); souffle(t + 0.1, [[0.5, 0.07], [1.1, 0.0001]], [[0, 300], [0.5, 600], [1.1, 260]], 1.5); } if (q === 'reveil') { ton(t, 523, 523, 0.09, 0.13, 'triangle'); ton(t + 0.08, 784, 784, 0.16, 0.13, 'triangle'); }
    if (q === 'juste' && mien && rare('juste', 35)) { ton(t, v[2] ? 784 : 587, v[2] ? 784 : 587, 0.09, 0.09, 'triangle'); if (v[2]) ton(t + 0.03, 1175, 1175, 0.12, 0.05, 'sine'); } if (q === 'faux' && moi !== undefined && mien) ton(t, 196, 147, 0.16, 0.16, 'square');
    if (q === 'charge') { fanfare(t, [[0, 0, 0.1], [0, 0.13, 0.1], [7, 0.26, 0.25]], 0.8); } if (q === 'part') souffle(t, [[0.2, 0.32], [0.45, 0.0001]], [[0, 300], [0.4, 2400]], 1);
    if (q === 'choc') { x = v[1] / 100; Effets.cri('impact', 0.35 + 0.5 * Math.min(1, x)); tambour(t, 0.35 + 0.35 * x, 200); gemir(t + 0.12, 0.3 + 0.35 * x, 190); souffle(t + 0.35, [[0.1, 0.1], [1.4, 0.0001]], [[0, 2600], [0.4, 900], [0.8, 2200], [1.4, 500]], 5); if (v[3]) fanfare(t + 0.4, [[0, 0, 0.12], [4, 0.12, 0.12], [7, 0.24, 0.35]], 1); }
    if (q === 'tour') { x = v[1] / Math.max(1, n); suivre.serie = v[3]; if (v[1]) { ton(t, 98, 55, 0.24, 0.2 + 0.35 * x, 'sine'); souffle(t, [[0.003, 0.2 * x], [0.09, 0.0001]], [[0, 700], [0.09, 240]], 0.6); } if (v[3] > 1) ton(t + 0.05, hz(Math.min(14, [0, 2, 4, 5, 7, 9, 11, 12][(v[3] - 1) % 8]) + 3), hz(Math.min(14, [0, 2, 4, 5, 7, 9, 11, 12][(v[3] - 1) % 8]) + 3), 0.2, 0.12, 'triangle'); }
    if (q === 'emmele') { suivre.serie = 0; [0, 0.09, 0.18, 0.27].forEach(function (d, k) { souffle(t + d, [[0.005, 0.2], [0.06, 0.0001]], [[0, 1800 - k * 300], [0.06, 700]], 1); }); gemir(t + 0.35, 0.35, 120); } if (q === 'repart') ton(t, 330, 494, 0.16, 0.13, 'triangle');
    if (q === 'respire') souffle(t, [[1.5, 0.3], [2.3, 0.12], [2.5, 0.0001]], [[0, 260], [2.2, 1300]], 1.6); if (q === 'baille') { chanter(t, 3.9, [92, 138, 186], 'a', 'o', 0.24, 0.62); souffle(t, [[0.8, 0.09], [4, 0.0001]], [[0, 420], [1.6, 900], [4, 300]], 1.2); }
    if (q === 'avale') { ton(t, 420, 85, 0.28, 0.4, 'sine'); ton(t + 0.24, 120, 240, 0.12, 0.3, 'sine'); gemir(t + 0.4, 0.5, 210); fanfare(t + 0.75, [[3, 0, 0.12], [7, 0.12, 0.3]], 0.9); } if (q === 'endormis') { ton(t, 523, 262, 1.1, 0.12, 'triangle'); ton(t + 0.2, 392, 196, 1.2, 0.1, 'triangle'); }
    if (q === 'souffle') { i = v[1] > 0 ? -0.75 : 0.75; ton(t, 659, 659, 0.1, 0.15, 'triangle', i); ton(t + 0.15, 659, 659, 0.12, 0.15, 'triangle', i); souffle(t + 1.05, [[0.25, 0.3], [0.9, 0.28], [1.35, 0.0001]], [[0, 300], [0.5, 1100], [1.35, 380]], 1.1, 'bandpass', i * 0.6); }
    if (q === 'tombe' && rare('tombe', 90)) { ton(t, 740, 160, 0.42, 0.14, 'triangle'); souffle(t + 0.4, [[0.004, 0.3], [0.14, 0.0001]], [[0, 500], [0.14, 200]], 0.7); } if (q === 'remonte' && rare('remonte', 90)) ton(t, 262, 523, 0.16, 0.12, 'triangle'); if (q === 'palier') { fanfare(t, [[0, 0, 0.11], [4, 0.11, 0.11], [7, 0.22, 0.11], [12, 0.33, 0.4]], 1); ton(t + 0.56, 190, 178, 1.3, 0.4, 'triangle'); ton(t + 0.56, 502, 498, 0.8, 0.13, 'sine'); gemir(t + 0.62, 0.4, 200); }
    if (q === 'oreiller') { x = v[3] / Math.max(1, n); i = v[2] === 1 ? -0.5 : 0.5; suivre.serie = x >= 1 ? suivre.serie + 1 : 0; if (v[3]) { souffle(t, [[0.004, 0.2 + 0.3 * x], [0.13, 0.0001]], [[0, 1100], [0.13, 260]], 0.6, 'lowpass', i); ton(t + 0.22, 130, 62, 0.16, 0.18 + 0.3 * x, 'sine'); if (x >= 1 && n > 1) ton(t + 0.05, 880, 880, 0.12, 0.09, 'triangle'); } else { souffle(t, [[0.004, 0.24], [0.2, 0.0001]], [[0, 420], [0.2, 160]], 0.7, 'lowpass', i); ton(t, 233, 165, 0.2, 0.09, 'triangle', i); } }
    if (q === 'tape' && rare('tape', 38)) { souffle(t, [[0.003, 0.15], [0.06, 0.0001]], [[0, 1300], [0.06, 420]], 0.7, 'lowpass', v[2] === 1 ? -0.5 : 0.5); } if (q === 'rafale') { for (i = 0; i < 10; i++) souffle(t + i * 0.045, [[0.003, 0.06 + i * 0.016], [0.05, 0.0001]], [[0, 2000], [0.05, 1500]], 0.7); fanfare(t + 0.45, [[7, 0, 0.3]], 1); } if (q === 'calme') ton(t, 523, 392, 0.2, 0.1, 'triangle');
    if (q === 'hisse') { x = v[2]; suivre.serie = v[1] >= n ? suivre.serie + 1 : 0; if (x > 0) { souffle(t, [[0.06, 0.3], [0.55, 0.0001]], [[0, 900], [0.3, 2600], [0.55, 1400]], 1.2, 'bandpass', -0.4); for (i = 0; i < 6; i++) ton(t + i * 0.05, 1300 + (i % 3) * 180, 1250 + (i % 3) * 160, 0.05, 0.05, 'triangle', -0.5 + i * 0.04); gemir(t + 0.1, 0.3, 230); } else if (!v[5]) { ton(t, 130, 98, 0.35, 0.18, 'sawtooth'); } }
    if (q === 'hou') { x = v[1] / Math.max(1, n); suivre.serie = x >= 1 ? suivre.serie + 1 : 0; if (v[1]) hou(t, 0.2 + 0.5 * x); if (v[2] && x >= 0.99) gemir(t + 0.2, 0.22, 170 + Math.random() * 50); } if (q === 'sprint') { hou(t, 0.7); souffle(t, [[4.6, 0.16], [5, 0.0001]], [[0, 400], [4.8, 3600]], 1.2); for (i = 0; i < 40; i++) if (i % 4 !== 3) tambour(t + i * 0.125, 0.1 + i * 0.004, 150 + i * 2); } if (q === 'souffle2') { souffle(t, [[0.4, 0.14], [1.2, 0.0001]], [[0, 700], [1.2, 260]], 1.4); }
    if (q === 'saute' && rare('saute', 40)) { ton(t, 330, 880, 0.2, 0.14, 'triangle'); } if (q === 'plumes' && rare('plumes', 50)) souffle(t, [[0.01, 0.05], [0.09, 0.0001]], [[0, 2600], [0.09, 4200]], 1.4, 'bandpass', Math.random() - 0.5);
    if (q === 'mort') mourir(v[1], v[2], t); if (q === 'dodo') { if (v[1] === 'berce') berceuse(); if (v[1] === 'borde') souffle(t, [[0.7, 0.14], [2, 0.0001]], [[0, 300], [0.8, 900], [2, 260]], 0.8); if (v[1] === 'nuit') { ton(t, 1200, 700, 0.05, 0.12, 'square'); souffle(t + 0.4, [[1, 0.1], [2, 0.0001]], [[0, 180], [1, 360], [2, 160]], 1.6, 'lowpass'); } }
  }
  function mourir(k, x, t) {
    var i; if (k === 'choc') { Effets.cri('impact', 0.9); tambour(t, 0.75, 140); ton(t, 70, 32, 1.1, 0.45, 'sine'); } if (k === 'baille') { chanter(t, 1, [392], 'a', 'o', 0.16, 0.66); }
    if (k === 'bouton') { [0, 0.42, 0.72, 0.92, 1.06, 1.15].forEach(function (d, j) { ton(t + d, 1100 - j * 40, 1080 - j * 40, 0.16, 0.14 / (1 + j * 0.5), 'triangle'); }); } if (k === 'envie') { ton(t, 262, 392, 0.3, 0.12, 'triangle'); } if (k === 'leve') { souffle(t, [[0.5, 0.2], [1.1, 0.0001]], [[0, 180], [1, 620]], 3); ton(t, 60, 120, 1, 0.3, 'triangle'); }
    if (k === 'saut') { tambour(t, 0.65, 150); ton(t, 58, 34, 0.6, 0.4, 'sine'); chanter(t + 0.02, 0.22, CHOEUR.map(function (f) { return f * Math.pow(2, [0, 2, 4, 5, 7][x - 1] / 12); }), 'e', 'ai', 0.36, 1.02); fanfare(t, [[[0, 2, 4, 5, 7][x - 1], 0, 0.3]], 1.1); for (i = 0; i < 4; i++) souffle(t + 0.05 + i * 0.05, [[0.003, 0.09], [0.05, 0.0001]], [[0, 3000], [0.05, 1800]], 2); }
    if (k === 'gonfle') { ton(t, 90, 620, 1.55, 0.3, 'sawtooth'); souffle(t, [[1.45, 0.34], [1.6, 0.0001]], [[0, 300], [1.55, 5200]], 1.2); for (i = 0; i < 14; i++) ton(t + i * i * 0.0078, 300 + i * 60, 420 + i * 70, 0.06, 0.09, 'triangle'); }
    if (k === 'boum') { Effets.cri('explosion', 1); ton(t, 95, 26, 1.8, 0.7, 'sine'); souffle(t, [[0.01, 0.7], [0.5, 0.26], [2.4, 0.0001]], [[0, 3800], [0.4, 700], [2.4, 120]], 0.5, 'lowpass'); souffle(t + 0.2, [[0.4, 0.14], [1.5, 0.0001]], [[0, 160], [0.8, 420], [1.5, 1500]], 2.5); }
    if (k === 'ouais') ouais(t, 1); if (k === 'titre') { fanfare(t, [[3, 0, 0.14], [3, 0.16, 0.14], [3, 0.32, 0.14], [7, 0.48, 0.3], [5, 0.8, 0.14], [7, 0.96, 0.14], [10, 1.12, 0.9]], 1.3); tambour(t + 0.48, 0.6); tambour(t + 1.12, 0.8); ouais(t + 1.2, 0.8); } if (k === 'remue') for (i = 0; i < 7; i++) souffle(t + i * 0.09, [[0.02, 0.08], [0.08, 0.0001]], [[0, 2400], [0.08, 3300]], 1.2);
    if (k === 'pouf') { ton(t, 330, 990, 0.12, 0.26, 'sine'); souffle(t, [[0.005, 0.2], [0.12, 0.0001]], [[0, 1500], [0.12, 600]], 0.7); } if (k === 'boing' && rare('boing', 90)) { ton(t, 250, 420, 0.13, 0.2, 'triangle'); }
    if (k === 'tombe' && rare('t' + x, 70)) { if (x === 'piece') ton(t, 1500 + Math.random() * 500, 1450, 0.13, 0.05, 'triangle', Math.random() - 0.5); else if (x === 'ressort') ton(t, 220, 480, 0.16, 0.1, 'triangle', Math.random() - 0.5); else if (x === 'coussin') ton(t, 120, 60, 0.12, 0.2, 'sine'); else if (x === 'telecommande') ton(t, 700, 500, 0.05, 0.08, 'square'); }
  }
  // Le grand compte avant le coup de grâce : le sol qui gronde de plus en plus, puis trois coups.
  function compter(n) { if (!pret()) return; var t = la(); if (n > 0) { tambour(t, 0.6 + (3 - n) * 0.15, 180); ton(t, 392, 392, 0.2, 0.16, 'square'); } else { tambour(t, 0.7, 210); fanfare(t, [[12, 0, 0.7]], 1); souffle(t, [[0.3, 0.2], [0.9, 0.0001]], [[0, 500], [0.9, 3600]], 1); } }
  function grave() { if (!pret()) return; var t = la(); ton(t, 44, 66, 3, 0.4, 'sine', 0, 0.8); souffle(t, [[2.6, 0.12], [3, 0.0001]], [[0, 120], [3, 420]], 1.5, 'lowpass'); }
  function tic(haut) { if (pret()) ton(la(), haut ? 880 : 587, haut ? 880 : 587, 0.09, 0.16, 'square'); }
  return { baisser: function (b) { doux = b ? 0.45 : 1; }, evenement: evenement, suivre: suivre, parler: parler, compter: compter, grave: grave, tic: tic, ouais: function () { if (pret()) ouais(la(), 0.8); } };
})();
