// Criaturas : tout ce qui s'entend. Les monstres chantent le cri qu'on leur a donné, avec leur propre gorge ; les coups, la boue et la fanfare sont fabriqués à la volée.
// La scène (criaturas-dessin.js) demande ses bruits par leur nom, avec bruit(quoi, détails). Rien ne sort tant que cet écran n'a pas le droit de jouer du son.
var CriaturasSons = (function () {
  var V = CriaturasVoix, G = CriaturasGenes, borne = V.borne, FS = 24000, ondes = null, salle = null, voix = {}, ordre = [], dernier = {}, tenu = null, moins = 1;
  function pret() { return !!Son.actif && Son.reveiller() && !!Son.sortie; }
  function la() { return Son.ctx.currentTime; }
  function rare(q, ms) { var t = performance.now(); if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
  function hasard(a, b) { return a + Math.random() * (b - a); }

  // ---------- les outils ----------
  // Une enveloppe [[instant, volume]…], envoyée à la sortie et, pour une part, dans l'écho de l'arène.
  function voie(t, points, echo, pan) {
    var c = Son.ctx, g = c.createGain(), s = g, e; g.gain.setValueAtTime(0.0001, t); points.forEach(function (p) { g.gain.linearRampToValueAtTime(Math.max(0.0001, p[1] * moins), t + p[0]); });
    if (pan && c.createStereoPanner) { s = c.createStereoPanner(); s.pan.value = pan; g.connect(s); } s.connect(Son.sortie); if (echo) { e = c.createGain(); e.gain.value = echo; s.connect(e); e.connect(arene()); } return g;
  }
  // L'écho de l'amphithéâtre : une seconde de pierre, fabriquée une fois.
  function arene() {
    var c = Son.ctx; if (salle && salle.context === c) return salle; var n = Math.floor(c.sampleRate * 1.1), b = c.createBuffer(2, n, c.sampleRate), k, i, d; for (k = 0; k < 2; k++) { d = b.getChannelData(k); for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 900 ? i / 900 : 1); }
    salle = c.createConvolver(); salle.buffer = b; salle.connect(Son.sortie); return salle;
  }
  function bruitBlanc() { if (ondes) return ondes; var c = Son.ctx, n = c.sampleRate * 2, d, i; ondes = c.createBuffer(1, n, c.sampleRate); d = ondes.getChannelData(0); for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return ondes; }
  // Du bruit dans un filtre qui se promène. f : [[instant, hertz]…].
  function souffle(t, points, f, q, type, echo, pan) {
    var c = Son.ctx, s = c.createBufferSource(), x = c.createBiquadFilter(); s.buffer = bruitBlanc(); s.loop = true; x.type = type || 'bandpass'; x.Q.value = q || 0.8; x.frequency.setValueAtTime(f[0][1], t + f[0][0]);
    f.slice(1).forEach(function (p) { x.frequency.exponentialRampToValueAtTime(p[1], t + p[0]); }); s.connect(x); x.connect(voie(t, points, echo, pan)); s.start(t, Math.random()); s.stop(t + points[points.length - 1][0] + 0.03);
  }
  function ton(t, f0, f1, duree, v, forme, echo, pan) {
    var o = Son.ctx.createOscillator(); o.type = forme || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree); o.connect(voie(t, [[0.006, v], [duree * 0.45, v * 0.5], [duree, 0.0001]], echo, pan)); o.start(t); o.stop(t + duree + 0.03);
  }
  function coup(t, v, f) { ton(t, f || 150, 42, 0.42, v, 'sine', 0.1); souffle(t, [[0.004, v * 0.6], [0.09, 0.0001]], [[0, 1300], [0.09, 260]], 0.6, 'lowpass', 0.15); }
  function bulle(t, f, v) { ton(t, f, f * 2.4, 0.075, v, 'sine', 0.12, hasard(-0.4, 0.4)); }
  function gluant(t, d, v) { souffle(t, [[0.02, v], [d * 0.5, v * 0.7], [d, 0.0001]], [[0, 420], [d * 0.4, 1700], [d, 300]], 2.6, 'bandpass', 0.15); for (var i = 0; i < d * 16; i++) bulle(t + Math.random() * d, hasard(150, 520), v * hasard(0.12, 0.4)); }

  // ---------- la voix des monstres ----------
  // Le même cri dans la même gorge ne se fabrique qu'une fois. Les seize derniers restent.
  function fabriquer(genes, c, code) {
    var g = G.gorge(genes), k = code + '|' + [g.ton, g.gorge, g.grogne, g.tremble].join(), d, b; if (voix[k]) return voix[k]; d = V.chanter(c, FS, g); b = Son.ctx.createBuffer(1, d.length, FS); b.getChannelData(0).set(d);
    voix[k] = b; ordre.push(k); if (ordre.length > 16) delete voix[ordre.shift()]; return b;
  }
  function crier(genes, c, code, o) {
    if (!c || !pret()) return 0; o = o || {}; var s = Son.ctx.createBufferSource(), v = (o.v || 0.8) * (0.75 + 0.25 * c.force); s.buffer = fabriquer(genes, c, code || V.coder(c)); s.playbackRate.value = o.vite || 1; s.connect(voie(la() + 0.01, [[0.01, v], [V.duree(c) + 0.3, v]], o.echo === undefined ? 0.4 : o.echo, o.pan)); s.start(la() + 0.01); if (o.seul) { taire(); tenu = s; } return V.duree(c);
  }
  function taire() { if (tenu) try { tenu.stop(); } catch (e) { /* déjà fini */ } tenu = null; }
  // Le chœur du public : des dizaines de petites gorges. haut : content ; bas : déçu.
  function public_(v, content, apres) {
    if (!pret() || !rare('public', 700)) return; var t = la() + (apres || 0), i, f; for (i = 0; i < 9; i++) { f = hasard(260, 620); var o = Son.ctx.createOscillator(), x = Son.ctx.createBiquadFilter(), d = hasard(0.7, 1.3), a = t + Math.random() * 0.25; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, a); o.frequency.linearRampToValueAtTime(f * (content ? 1.35 : 0.72), a + d); x.type = 'bandpass'; x.Q.value = 3; x.frequency.setValueAtTime(content ? 700 : 500, a); x.frequency.linearRampToValueAtTime(content ? 1500 : 380, a + d); o.connect(x); x.connect(voie(a, [[0.08, 0.075 * v], [d * 0.7, 0.06 * v], [d, 0.0001]], 0.5, hasard(-0.8, 0.8))); o.start(a); o.stop(a + d + 0.05); }
    souffle(t, [[0.15, 0.05 * v], [1.3, 0.0001]], [[0, 1200], [1.3, 1900]], 0.6, 'bandpass', 0.4);
  }

  // ---------- les attaques, une par sorte ----------
  // L'impact tombe toujours 0,8 seconde après (CriaturasCorps.IMPACT) : le bruit du choc, lui, est commandé par la scène.
  var ATTAQUES = {
    langue: function (t) { souffle(t + 0.45, [[0.05, 0.3], [0.22, 0.0001]], [[0, 700], [0.22, 4200]], 2, 'bandpass', 0.2); ton(t + 0.45, 240, 900, 0.25, 0.2, 'sine', 0.2); },
    saut: function (t) { ton(t + 0.1, 120, 420, 0.35, 0.22, 'triangle', 0.2); souffle(t + 0.35, [[0.3, 0.3], [0.45, 0.0001]], [[0, 2200], [0.45, 300]], 1, 'bandpass', 0.2); },
    creuse: function (t) { souffle(t, [[0.15, 0.5], [0.7, 0.4], [0.82, 0.0001]], [[0, 90], [0.6, 240], [0.82, 700]], 0.7, 'lowpass', 0.2); },
    charge: function (t) { for (var i = 0; i < 9; i++) coup(t + 0.12 + i * 0.075, 0.12 + i * 0.025, 120); },
    roule: function (t) { souffle(t + 0.15, [[0.2, 0.45], [0.6, 0.5], [0.68, 0.0001]], [[0, 140], [0.68, 420]], 1.2, 'lowpass', 0.25); for (var i = 0; i < 6; i++) coup(t + 0.25 + i * 0.09, 0.16, 90); },
    rebond: function (t) { [0.12, 0.38, 0.58].forEach(function (x, i) { ton(t + x, 180 + i * 60, 520 + i * 90, 0.17, 0.24, 'sine', 0.2); }); },
    fouet: function (t) { souffle(t + 0.4, [[0.28, 0.25], [0.36, 0.55], [0.42, 0.0001]], [[0, 500], [0.3, 2500], [0.42, 6500]], 1.4, 'bandpass', 0.3); },
    souffle: function (t) { souffle(t + 0.42, [[0.12, 0.6], [0.6, 0.45], [0.95, 0.0001]], [[0, 300], [0.2, 1100], [0.95, 260]], 0.5, 'lowpass', 0.3); },
    spores: function (t) { [0.42, 0.58, 0.74].forEach(function (x) { souffle(t + x, [[0.015, 0.4], [0.18, 0.0001]], [[0, 900], [0.18, 260]], 0.8, 'lowpass', 0.25); }); },
    bec: function (t) { [0.42, 0.52, 0.62, 0.7].forEach(function (x) { ton(t + x, 1700, 700, 0.045, 0.3, 'square', 0.2); }); },
    pique: function (t) { ton(t + 0.2, 1500, 260, 0.6, 0.17, 'sawtooth', 0.3); souffle(t + 0.2, [[0.5, 0.35], [0.62, 0.0001]], [[0, 3200], [0.62, 600]], 1.2, 'bandpass', 0.2); },
    eclair: function (t) { for (var i = 0; i < 6; i++) { ton(t + 0.5 + i * 0.05, hasard(900, 2600), hasard(80, 300), 0.06, 0.16, 'square', 0.3); souffle(t + 0.5 + i * 0.05, [[0.003, 0.35], [0.05, 0.0001]], [[0, 7000], [0.05, 2500]], 0.7, 'highpass', 0.3); } },
  };

  // ---------- ce que la scène demande ----------
  // Dix morsures presque ensemble ne font pas dix fois plus de bruit : chacune baisse d'autant. foule : combien tombent dans la même vague.
  function foule(d) { return Math.pow(Math.max(1, d.foule || 1), -0.4); }
  var BRUITS = {
    cri: function (d) { crier(d.genes, d.c, d.code); },
    atterrit: function (d) { var t = la(), g = d.gros ? 1 : 0.6; coup(t, 0.7 * g, 110 + 90 * (1 - d.genes.poids)); souffle(t, [[0.01, 0.35 * g], [0.4, 0.0001]], [[0, 900], [0.4, 180]], 0.6, 'lowpass', 0.3); if (d.gros) public_(1, true); },
    eclore: function () { var t = la(); gluant(t, 0.7, 0.55); coup(t, 0.6, 170); souffle(t, [[0.008, 0.6], [0.24, 0.0001]], [[0, 3200], [0.24, 260]], 0.7, 'lowpass', 0.4); },
    pop: function (d) { var t = la(), i; for (i = 0; i < borne(d.n || 1, 1, 9); i++) ton(t + 0.12 + i * 0.09, 420 + i * 70, 980 + i * 90, 0.07, 0.3, 'sine', 0.25); },
    attaque: function (d) { moins = foule(d); (ATTAQUES[d.sorte] || ATTAQUES.saut)(la()); moins = 1; },
    choc: function (d) { var t = la(), f = borne(d.kilos / 30, 0.3, 1), i; moins = foule(d); coup(t, 0.6 + 0.4 * f, 190); gluant(t, 0.25 + 0.3 * f, 0.5); for (i = 0; i < 3 + 6 * f; i++) souffle(t + 0.03 + i * 0.045 + Math.random() * 0.02, [[0.003, 0.4], [0.035, 0.0001]], [[0, hasard(1500, 3800)], [0.035, 900]], 2.4, 'bandpass', 0.2); moins = 1; if (f > 0.55) public_(f, true, 0.25); },
    gloup: function () { if (!rare('gloup', 48)) return; var t = la(), f = hasard(190, 330); ton(t, f, f * 0.55, 0.06, 0.26, 'sine', 0.1); ton(t + 0.055, f * 0.6, f * 1.9, 0.07, 0.24, 'sine', 0.1); },
    egal: function () { var t = la(); [1, 1.52, 2.03, 2.71].forEach(function (k, i) { ton(t, 96 * k, 92 * k, 1.8 - i * 0.3, 0.3 / (i + 1), 'triangle', 0.4); }); public_(0.7, false); },
    mue: function () { var t = la(); gluant(t, 0.9, 0.35); [0, 3, 7, 10, 14].forEach(function (n, i) { ton(t + 0.25 + i * 0.09, 330 * Math.pow(2, n / 12), 330 * Math.pow(2, (n + 0.3) / 12), 0.5, 0.12, 'triangle', 0.6); }); },
    fanfare: function () { var t = la(), A = [[0, 0], [0.16, 0], [0.32, 0], [0.48, 5], [0.84, 3], [1, 5], [1.16, 9]]; A.forEach(function (n, i) { [0, 4, 7, -12].forEach(function (d) { ton(t + n[0], 262 * Math.pow(2, (n[1] + d) / 12), 262 * Math.pow(2, (n[1] + d) / 12), i === A.length - 1 ? 1.2 : 0.17, d === -12 ? 0.16 : 0.09, 'sawtooth', 0.35); }); coup(t + n[0], 0.3); }); public_(1.2, true, 0.9); },
  };
  function bruit(quoi, d) { if (pret() && BRUITS[quoi]) BRUITS[quoi](d || {}); }

  // ---------- ce que l'écran demande ----------
  var S = {
    bruit: bruit, crier: crier, taire: taire, applaudir: function (v, content) { public_(v || 1, content !== false); },
    // Fabriquer un cri à l'avance : le jouer ne coûte alors plus rien.
    preparer: function (genes, code) { var c = Son.ctx && Son.actif && V.decoder(code); if (c) fabriquer(genes, c, code); },
    // La note qui monte : un petit coup par palier, de plus en plus aigu.
    note: function (x) { if (pret() && rare('note', 45)) ton(la(), 300 + x * 9, 300 + x * 9, 0.05, 0.14, 'square', 0.1); },
    noteFinie: function (gagne) { if (!pret()) return; var t = la(); (gagne ? [523, 659, 784] : [311, 262]).forEach(function (f, i) { ton(t + i * 0.07, f, f, 0.28, 0.2, 'triangle', 0.3); }); },
    gong: function () { if (!pret()) return; var t = la(); [1, 1.5, 2.25, 3.1].forEach(function (k, i) { ton(t, 196 * k, 194 * k, 0.55 - i * 0.1, 0.22 / (i + 1), 'triangle', 0.3); }); },
    tic: function (haut) { if (pret()) ton(la(), haut ? 1320 : 880, haut ? 1320 : 880, 0.06, 0.16, 'square'); },
    page: function () { if (pret()) souffle(la(), [[0.06, 0.16], [0.24, 0.0001]], [[0, 700], [0.24, 2600]], 1, 'bandpass', 0.1); },
    // Le doigt qui dessine un cri s'entend, sur un téléphone qui a le droit de sonner.
    doigt: (function () { var o = null, g = null; return function (hz, v) { if (!v || !pret()) { if (g) { g.gain.setTargetAtTime(0, la(), 0.02); var a = o; o = g = null; setTimeout(function () { try { a.stop(); } catch (e) { /* déjà */ } }, 150); } return; } if (!o) { o = Son.ctx.createOscillator(); g = Son.ctx.createGain(); o.type = 'sawtooth'; g.gain.value = 0; o.connect(g); g.connect(Son.sortie); o.start(); } o.frequency.setTargetAtTime(hz, la(), 0.015); g.gain.setTargetAtTime(0.14 * v, la(), 0.02); }; })(),
  };
  return S;
})();
