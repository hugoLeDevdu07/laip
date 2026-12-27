// Un Seul Corps, les bruits, tous fabriqués à la volée : le pas mou d'un géant, ce qu'il écrase, les coqs, le train, et ses gémissements d'ivrogne.
var GeantSons = (function () {
  var dernier = {}, ondes = null, BOUCHE = { ou: [310, 760, 2300], o: [430, 860, 2450], a: [740, 1250, 2600], i: [290, 2200, 3000], e: [420, 1900, 2600] }; // trois résonances par voyelle, en hertz
  function pret() { return !!Son.actif && Son.reveiller() && !!Son.sortie; }
  function la() { return Son.ctx.currentTime + 0.005; }
  function rare(q, ms) { var t = performance.now(); if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
  function hz(n) { return 220 * Math.pow(2, n / 12); }

  // ---------- les outils ----------
  // Une enveloppe [[instant, volume]…], reliée à la sortie, placée à gauche ou à droite.
  function voie(t, points, pan) { var c = Son.ctx, g = c.createGain(), s = g; g.gain.setValueAtTime(0.0001, t); points.forEach(function (p) { g.gain.linearRampToValueAtTime(Math.max(0.0001, p[1]), t + p[0]); }); if (pan && c.createStereoPanner) { s = c.createStereoPanner(); s.pan.value = pan; g.connect(s); } s.connect(Son.sortie); return g; }
  function bruit() { if (ondes) return ondes; var c = Son.ctx, n = c.sampleRate * 2, d, i; ondes = c.createBuffer(1, n, c.sampleRate); d = ondes.getChannelData(0); for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return ondes; }
  // Un souffle : du bruit dans un filtre qui se promène. f : [[instant, hertz]…].
  function souffle(t, points, f, q, type, pan) { var c = Son.ctx, s = c.createBufferSource(), x = c.createBiquadFilter(), fin = points[points.length - 1][0]; s.buffer = bruit(); s.loop = true; x.type = type || 'bandpass'; x.Q.value = q || 0.8; x.frequency.setValueAtTime(f[0][1], t + f[0][0]); f.slice(1).forEach(function (p) { x.frequency.exponentialRampToValueAtTime(p[1], t + p[0]); }); s.connect(x); x.connect(voie(t, points, pan)); s.start(t, Math.random()); s.stop(t + fin + 0.03); }
  function ton(t, f0, f1, duree, v, forme, pan, attaque) { var o = Son.ctx.createOscillator(); o.type = forme || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + duree); o.connect(voie(t, [[attaque || 0.006, v], [duree * 0.4, v * 0.45], [duree, 0.0001]], pan)); o.start(t); o.stop(t + duree + 0.03); }
  // Une gorge qui chante d'une voyelle à l'autre. P : [[instant, hertz]…]. rauque : sa voix d'ivrogne tremble un peu.
  function gorge(t, duree, P, de, vers, v, rauque, pan) {
    var c = Son.ctx, g = voie(t, [[0.04, v], [duree * 0.75, v * 0.8], [duree, 0.0001]], pan), pre = c.createGain(), o = c.createOscillator(), k, l; BOUCHE[de].forEach(function (f, i) { var x = c.createBiquadFilter(), n = c.createGain(); x.type = 'bandpass'; x.Q.value = [5, 8, 9][i]; x.frequency.setValueAtTime(f, t); x.frequency.linearRampToValueAtTime(BOUCHE[vers][i], t + duree * 0.7); n.gain.value = [2.6, 1.7, 0.8][i]; pre.connect(x); x.connect(n); n.connect(g); });
    o.type = 'sawtooth'; o.frequency.setValueAtTime(P[0][1], t); P.slice(1).forEach(function (p) { o.frequency.linearRampToValueAtTime(p[1], t + p[0]); }); if (rauque) { l = c.createOscillator(); k = c.createGain(); l.frequency.value = 27; k.gain.value = P[0][1] * rauque; l.connect(k); k.connect(o.frequency); l.start(t); l.stop(t + duree + 0.05); } o.connect(pre); o.start(t); o.stop(t + duree + 0.05);
  }
  function boum(t, v, haut) { ton(t, haut || 120, 38, 0.42, v, 'sine', 0, 0.003); souffle(t, [[0.003, v * 0.5], [0.12, 0.0001]], [[0, 900], [0.12, 200]], 0.6, 'lowpass'); }
  function gemir(t, v, h) { gorge(t, 0.6, [[0, h], [0.12, h * 1.15], [0.6, h * 0.6]], 'a', 'ou', 0.4 * v, 0.05); }
  function cloche(t, f, d, v, pan) { [1, 2.01, 2.76, 5.4].forEach(function (k, i) { ton(t, f * k, f * k, d / (1 + i * 0.8), v / (1 + i * 1.4), 'sine', pan, 0.002); }); }

  // ---------- ce qui casse, matière par matière ----------
  var BRUITS = {
    tuiles: function (t, p) { boum(t, 0.5, 150); for (var i = 0; i < 9; i++) souffle(t + 0.03 + i * 0.045 + Math.random() * 0.03, [[0.002, 0.2 - i * 0.015], [0.05, 0.0001]], [[0, 2300 + Math.random() * 900], [0.05, 900]], 2.2, 'bandpass', p); }, // un toit
    bois: function (t, p) { boum(t, 0.4, 170); for (var i = 0; i < 5; i++) { ton(t + i * 0.06, 420 - i * 45, 150, 0.07, 0.16, 'square', p); souffle(t + i * 0.06, [[0.002, 0.24], [0.06, 0.0001]], [[0, 1500], [0.06, 500]], 1.4, 'bandpass', p); } },
    verre: function (t, p) { boum(t, 0.4, 150); for (var i = 0; i < 12; i++) ton(t + i * 0.035 + Math.random() * 0.03, 1800 + Math.random() * 2600, 1700, 0.12, 0.05, 'triangle', p); souffle(t, [[0.004, 0.2], [0.3, 0.0001]], [[0, 5200], [0.3, 2600]], 0.9, 'highpass', p); },
    fer: function (t, p) { boum(t, 0.45, 130); [311, 466, 739, 1108].forEach(function (f, i) { ton(t + i * 0.012, f, f * 0.97, 0.5, 0.1, 'square', p, 0.002); }); souffle(t, [[0.003, 0.24], [0.2, 0.0001]], [[0, 2600], [0.2, 900]], 0.8, 'bandpass', p); },
    mou: function (t, p) { ton(t, 200, 70, 0.22, 0.4, 'sine', p); souffle(t, [[0.02, 0.3], [0.32, 0.0001]], [[0, 900], [0.32, 260]], 0.8, 'lowpass', p); },
    eau: function (t, p) { souffle(t, [[0.015, 0.5], [0.4, 0.0001]], [[0, 500], [0.1, 2400], [0.4, 700]], 0.9, 'bandpass', p); for (var i = 0; i < 5; i++) ton(t + 0.12 + i * 0.07, 300 + Math.random() * 500, 700 + Math.random() * 500, 0.06, 0.09, 'sine', p); },
    bete: function (t, p) { ton(t, 620, 1150, 0.1, 0.24, 'sawtooth', p); ton(t + 0.1, 1150, 420, 0.24, 0.2, 'sawtooth', p); boum(t, 0.3, 160); },
    mouton: function (t, p) { gorge(t, 0.5, [[0, 330], [0.5, 290]], 'e', 'a', 0.34, 0.12, p); boum(t, 0.25, 160); },
    roche: function (t, p) { boum(t, 0.6, 100); for (var i = 0; i < 6; i++) souffle(t + i * 0.07, [[0.003, 0.24 - i * 0.03], [0.09, 0.0001]], [[0, 700], [0.09, 240]], 1, 'lowpass', p); },
    foule: function (t, p) { for (var i = 0; i < 5; i++) gorge(t + i * 0.05, 0.4, [[0, 380 + i * 70], [0.12, 520 + i * 80], [0.4, 330 + i * 40]], 'a', 'i', 0.12, 0, p ? p : i * 0.3 - 0.6); },
  };
  // Une maison se casse en tuiles ; le reste, selon ce qu'il est.
  var MATIERE = { voiture: 'fer', wagon: 'fer', tracteur: 'fer', signal: 'fer', train: 'fer', chat: 'bete', mouette: 'bete', marmotte: 'bete', mouton: 'mouton', moutons: 'mouton', foule: 'foule', fontaine: 'eau', flaque: 'eau', verglas: 'eau', arbre: 'bois', caisses: 'bois', barque: 'bois', stand: 'bois', guerite: 'bois', epouvantail: 'bois', moulin: 'bois', sapin: 'bois', chalet: 'bois', kiosque: 'verre', phare: 'verre', tasse: 'verre', chapiteau: 'mou', barbe: 'mou', valise: 'mou', meule: 'mou', rocher: 'roche', crevasse: 'roche' };

  function coq(t, k) { var f = 1 + (k || 0) * 0.04; gorge(t, 0.14, [[0, 520 * f], [0.14, 640 * f]], 'o', 'o', 0.24, 0.02, 0.4); gorge(t + 0.17, 0.12, [[0, 700 * f], [0.12, 720 * f]], 'o', 'i', 0.24, 0.02, 0.4); gorge(t + 0.32, 0.14, [[0, 780 * f], [0.14, 860 * f]], 'i', 'i', 0.24, 0.02, 0.4); gorge(t + 0.48, 0.75, [[0, 980 * f], [0.25, 940 * f], [0.75, 560 * f]], 'i', 'ou', 0.3, 0.03, 0.4); }
  function sifflet(t) { [0, 0.55].forEach(function (d) { [523, 622, 784].forEach(function (f) { ton(t + d, f, f * 1.01, d ? 0.9 : 0.4, 0.09, 'sawtooth', 0, 0.05); }); souffle(t + d, [[0.05, 0.12], [d ? 0.9 : 0.4, 0.0001]], [[0, 1800], [0.4, 2400]], 1.2); }); }

  // ---------- un événement de la trame, un bruit ----------
  // type : ce qu'il a cassé, d'après les règles.
  function evenement(v, type) {
    var q = v[0], i = v[1], p = i === 0 ? -0.35 : 0.35, t; if (!pret()) return; t = la();
    if (q === 'leve' && rare('leve', 90)) { souffle(t, [[0.09, 0.09], [0.26, 0.0001]], [[0, 260], [0.26, 700]], 1.4, 'bandpass', p); ton(t, 95 + 30 * i, 150 + 30 * i, 0.16, 0.07, 'triangle', p); } if (q === 'pose' && rare('pose', 70)) { boum(t, 0.5, 105); souffle(t + 0.03, [[0.02, 0.13], [0.16, 0.0001]], [[0, 420], [0.16, 200]], 1.6, 'bandpass', p); }
    if (q === 'ecrase' || q === 'choc') { (BRUITS[MATIERE[type] || 'tuiles'])(t, p); if (rare('aie', 900)) gemir(t + 0.22, 0.6, 150); if (q === 'choc') ton(t, 240, 180, 0.09, 0.2, 'square', p); }
    if (q === 'train') { Effets.cri('impact', 0.8); BRUITS.fer(t, 0); sifflet(t + 0.05); gemir(t + 0.3, 1, 190); } if (q === 'coq') coq(t + 0.35, (i - 6) / 2);
    if (q === 'tombe') { gorge(t, 0.8, [[0, 230], [0.8, 95]], 'o', 'ou', 0.5, 0.06); ton(t, 420, 90, 0.7, 0.13, 'triangle'); Effets.cri('impact', 0.8); boum(t + 0.62, 0.8, 90); BRUITS.tuiles(t + 0.66, 0); } if (q === 'debout') { [0, 4, 7, 12].forEach(function (n, k) { ton(t + k * 0.08, hz(n), hz(n), 0.16, 0.13, 'triangle'); }); gorge(t + 0.1, 0.35, [[0, 120], [0.35, 190]], 'o', 'a', 0.3, 0.05); }
    if (q === 'passe') { ton(t, 660, 990, 0.09, 0.09, 'triangle', p); souffle(t, [[0.05, 0.12], [0.22, 0.0001]], [[0, 700], [0.22, 1900]], 1.3, 'bandpass', p); } if (q === 'accroc') { ton(t, 880, 160, 0.5, 0.18, 'sawtooth', p); [0, 0.07, 0.16].forEach(function (d) { souffle(t + d, [[0.002, 0.24], [0.05, 0.0001]], [[0, 5600], [0.05, 3200]], 0.8, 'highpass', p); }); }
    if (q === 'cri') { gorge(t, 0.75, [[0, 110], [0.1, 175], [0.75, 120]], 'o', 'a', 0.6, 0.08); gorge(t, 0.75, [[0, 165], [0.1, 262], [0.75, 180]], 'o', 'a', 0.3, 0.08); if (i === 1) BRUITS.foule(t + 0.25, 0); if (i === -1) { ton(t + 0.8, 392, 330, 0.18, 0.12, 'triangle'); ton(t + 1, 330, 262, 0.3, 0.12, 'triangle'); } }
    if (q === 'vent') souffle(t, [[0.5, 0.34], [2.4, 0.28], [3.4, 0.0001]], [[0, 260], [1, 900], [2, 480], [3.4, 220]], 2.4, 'bandpass', i > 0 ? -0.7 : 0.7); if (q === 'gonfle') { gorge(t, 0.8, [[0, 90], [0.8, 165]], 'ou', 'o', 0.24, 0.03); souffle(t, [[0.7, 0.14], [0.85, 0.0001]], [[0, 240], [0.8, 900]], 1.6); } if (q === 'hic') { gorge(t, 0.13, [[0, 240], [0.13, 470]], 'i', 'i', 0.6, 0); boum(t, 0.4, 170); }
    if (q === 'arrive') { [[0, 0], [4, 0.13], [7, 0.26], [12, 0.39]].forEach(function (n) { [0, 4, 7].forEach(function (a, k) { ton(t + n[1], hz(n[0] + a - (k ? 12 : 0)), hz(n[0] + a - (k ? 12 : 0)), n[0] === 12 ? 0.6 : 0.14, k ? 0.05 : 0.12, 'sawtooth'); }); }); } if (q === 'porte') { [0, 3, 6, 9].forEach(function (n, k) { ton(t + k * 0.24, hz(-n), hz(-n - 0.6), 0.26, 0.15, 'triangle'); }); }
  }
  // Les deux fins. q vient du film (geant-film.js), à l'image près.
  function film(q) {
    if (!pret()) return; var t = la(), i;
    if (q === 'porte') { gorge(t, 0.9, [[0, 260], [0.3, 330], [0.9, 240]], 'i', 'e', 0.18, 0.2); ton(t, 330, 520, 0.8, 0.05, 'sawtooth'); } if (q === 'bong') { cloche(t, 165, 1.4, 0.4); gemir(t + 0.12, 0.8, 170); } if (q === 'claque') { boum(t, 0.7, 150); souffle(t, [[0.002, 0.4], [0.09, 0.0001]], [[0, 1300], [0.09, 300]], 0.7); } if (q === 'boum') { Effets.cri('impact', 0.9); boum(t, 0.9, 80); for (i = 0; i < 4; i++) ton(t + 0.2 + i * 0.12, 190 - i * 14, 230 - i * 14, 0.1, 0.12 - i * 0.02, 'triangle'); }
    if (q === 'eteint') { ton(t, 1250, 800, 0.04, 0.16, 'square'); } if (q === 'ronfle') { gorge(t, 1.05, [[0, 62], [1.05, 78]], 'o', 'a', 0.5, 0.3); souffle(t + 1.2, [[0.35, 0.14], [0.95, 0.0001]], [[0, 900], [0.95, 420]], 3); } if (q === 'soleil') { [0, 4, 7, 11, 14].forEach(function (n, k) { ton(t + k * 0.22, hz(n), hz(n), 1.8, 0.09, 'triangle', 0, 0.25); }); }
    if (q === 'pierre') { for (i = 0; i < 16; i++) souffle(t + i * 0.13 + Math.random() * 0.05, [[0.003, 0.16], [0.07, 0.0001]], [[0, 900 + Math.random() * 1400], [0.07, 400]], 2.4); gorge(t, 2, [[0, 150], [2, 62]], 'a', 'ou', 0.4, 0.05); } if (q === 'fige') { boum(t, 0.9, 70); cloche(t, 98, 2.2, 0.3); } if (q === 'oiseau') [0, 0.12, 0.3].forEach(function (d) { ton(t + d, 2300, 3100, 0.07, 0.09, 'sine', 0.4); }); if (q === 'flash') { souffle(t, [[0.002, 0.3], [0.05, 0.0001]], [[0, 6000], [0.05, 2500]], 0.7, 'highpass'); ton(t + 0.06, 2400, 5200, 0.5, 0.02, 'sine'); }
  }
  return { evenement: evenement, film: film };
})();
