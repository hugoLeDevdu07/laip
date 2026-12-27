// Bébé Monstre : tous les bruits, fabriqués à la volée. Ceux du bébé sortent du berceau, ceux de la maison du téléphone de leur gardien, et la berceuse de la télé quand il y en a une.
// Le micro du berceau écoute la pièce : LAIP retire ce que ce téléphone joue lui-même (Micro.voix), et le PC ne compte pas la salle pendant un vacarme de la maison.
var BebeSons = (function () {
  var G = BebeRegles, ondes = null, dernier = {}, DO = 262;
  function pret() { return !!Son.actif && Son.reveiller() && !!Son.sortie; }
  function la() { return Son.ctx.currentTime + 0.01; }
  function rare(q, s) { var t = performance.now() / 1000; if (t - (dernier[q] || -99) < s) return false; dernier[q] = t; return true; }
  function voie(t, points, vers) { var g = Son.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); points.forEach(function (p) { g.gain.linearRampToValueAtTime(Math.max(0.0001, p[1]), t + p[0]); }); g.connect(vers || Son.sortie); return g; }
  function bruit() { if (ondes) return ondes; var c = Son.ctx, n = c.sampleRate, d, i; ondes = c.createBuffer(1, n, c.sampleRate); d = ondes.getChannelData(0); for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return ondes; }
  // Un souffle filtré : type du filtre, fréquence de départ et d'arrivée, largeur.
  function souffle(t, duree, volume, type, de, a, q) { var c = Son.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = bruit(); s.loop = true; f.type = type; f.Q.value = q || 1; f.frequency.setValueAtTime(de, t); f.frequency.linearRampToValueAtTime(a || de, t + duree); s.connect(f); f.connect(voie(t, [[Math.min(0.02, duree * 0.2), volume], [duree * 0.6, volume * 0.7], [duree, 0.0001]])); s.start(t, Math.random() * 0.5); s.stop(t + duree + 0.05); }
  // Une gorge : une dent de scie qui glisse d'une hauteur à l'autre, dans une bouche à deux résonances. rauque : le grain.
  function gorge(t, duree, volume, hauteurs, bouche, rauque) {
    var c = Son.ctx, o = c.createOscillator(), e = voie(t, [[0.03, volume], [duree * 0.7, volume * 0.8], [duree, 0.0001]]); o.type = 'sawtooth'; o.frequency.setValueAtTime(hauteurs[0], t); hauteurs.forEach(function (x, i) { if (i) o.frequency.linearRampToValueAtTime(x, t + duree * i / (hauteurs.length - 1)); });
    if (rauque) { var l = c.createOscillator(), p = c.createGain(); l.type = 'square'; l.frequency.value = rauque; p.gain.value = hauteurs[0] * 0.18; l.connect(p); p.connect(o.frequency); l.start(t); l.stop(t + duree + 0.05); }
    bouche.forEach(function (b, i) { var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = b; f.Q.value = 4 + i * 2; o.connect(f); f.connect(e); }); o.start(t); o.stop(t + duree + 0.05);
  }
  function note(f, t, duree, volume, forme) { Son.note(f, t, duree, volume, forme || 'sine'); }
  // Une lame de boîte à musique.
  function lame(f, t, volume) { note(f, t, 0.9, volume); note(f * 3, t, 0.35, volume * 0.28); note(f * 5.4, t, 0.12, volume * 0.14); }
  function hz(demi) { return DO * Math.pow(2, demi / 12); }

  // ---------- la maison ----------
  // periode : le temps entre deux coups. Le vacarme recommence tant qu'on ne l'a pas calmé.
  var VACARMES = {
    chien: { periode: 0.95, f: function (t, k) { [0, 0.24].forEach(function (d) { gorge(t + d, 0.14, 0.8 * k, [320, 520, 260], [720, 1500], 60); souffle(t + d, 0.09, 0.25 * k, 'bandpass', 900, 600, 1); }); } },
    reveil: { periode: 0.8, f: function (t, k) { for (var i = 0; i < 9; i++) note(i % 2 ? 1180 : 990, t + i * 0.06, 0.07, 0.16 * k, 'square'); } },
    porte: { periode: 1.5, f: function (t, k) { gorge(t, 0.9, 0.55 * k, [150, 240, 190, 330], [900, 2100], 19); } },
    robinet: { periode: 0.62, f: function (t, k) { var o = Son.ctx.createOscillator(); o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.07); o.connect(voie(t, [[0.004, 0.5 * k], [0.09, 0.0001]])); o.start(t); o.stop(t + 0.12); note(760, t + 0.05, 0.16, 0.16 * k); } },
    radio: { periode: 1.6, f: function (t, k) { [0, 4, 7, 12, 7, 9, 5, 4].forEach(function (n, i) { note(hz(n + 12), t + i * 0.2, 0.17, 0.1 * k, 'square'); if (i % 2 === 0) note(hz(n - 12), t + i * 0.2, 0.2, 0.16 * k, 'triangle'); }); souffle(t, 1.5, 0.05 * k, 'bandpass', 2600, 1800, 2); } },
    volet: { periode: 1, f: function (t, k) { [0, 0.3].forEach(function (d) { souffle(t + d, 0.13, 0.9 * k, 'lowpass', 900, 240, 0.8); note(170, t + d, 0.12, 0.3 * k, 'triangle'); }); souffle(t, 0.9, 0.12 * k, 'bandpass', 500, 900, 3); } },
  };
  function vacarme(k, force) { if (!pret() || !rare('v' + k, VACARMES[k].periode)) return; VACARMES[k].f(la(), force || 1); }
  function prevenir() { if (pret()) { note(880, la(), 0.1, 0.05); note(1175, la() + 0.1, 0.14, 0.05); } }
  function calme() { if (pret()) { var t = la(); lame(784, t, 0.12); lame(1047, t + 0.1, 0.12); } }
  function claque() { if (pret()) { souffle(la(), 0.16, 1, 'lowpass', 1200, 200, 0.8); note(140, la(), 0.18, 0.4, 'triangle'); } }

  // ---------- le bébé ----------
  function bebe(quoi) {
    if (!pret()) return; var t = la();
    if (quoi === 'grogne') gorge(t, 0.42, 0.34, [210, 260, 180], [520, 1100], 26); if (quoi === 'geint') gorge(t, 0.6, 0.36, [330, 420, 300], [600, 1500], 0);
    if (quoi === 'soupir') { souffle(t, 0.7, 0.12, 'bandpass', 900, 420, 2); gorge(t, 0.5, 0.1, [300, 240], [500, 900], 0); } if (quoi === 'rit') [0, 0.13, 0.26].forEach(function (d, i) { gorge(t + d, 0.11, 0.32, [430 + i * 40, 540 + i * 40], [750, 1700], 0); });
    if (quoi === 'rot') { gorge(t, 0.75, 1, [92, 128, 74], [420, 980], 24); souffle(t, 0.5, 0.12, 'lowpass', 500, 260, 1); gorge(t + 0.95, 0.12, 0.3, [470, 560], [750, 1700], 0); }
    if (quoi === 'pleure') { gorge(t, 0.85, 0.75, [430, 640, 600, 420], [850, 1900], 13); gorge(t + 0.95, 0.16, 0.25, [520, 600], [900, 1900], 0); }
    if (quoi === 'ronronne') gorge(t, 0.55, 0.42, [74, 86, 74], [240, 560], 24); if (quoi === 'ronfle') souffle(t, 1.1, 0.05, 'bandpass', 260, 420, 3);
  }
  function pleurer() { if (pret() && rare('pleure', 1.25)) bebe('pleure'); }
  function scratch() { if (pret()) souffle(la(), 0.32, 0.9, 'highpass', 1800, 4200, 0.8); }
  function plop() { if (pret()) { var t = la(), o = Son.ctx.createOscillator(); o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.06); o.connect(voie(t, [[0.004, 0.4], [0.08, 0.0001]])); o.start(t); o.stop(t + 0.1); } }
  function tape() { if (pret()) { souffle(la(), 0.07, 0.5, 'lowpass', 500, 200, 1); } }
  // La boîte à musique joue l'air note à note, à la vitesse de la manivelle.
  var L = [].concat.apply([], G.AIR); function lamelle(i) { if (pret()) lame(hz(L[i % L.length][0] + 12), la(), 0.13); }
  function bon() { if (pret()) { var t = la(); lame(784, t, 0.12); lame(988, t + 0.1, 0.12); lame(1175, t + 0.2, 0.12); } }
  function rate() { if (pret()) { var t = la(); note(330, t, 0.2, 0.14, 'triangle'); note(247, t + 0.16, 0.36, 0.14, 'triangle'); } }
  function pris() { if (pret()) { var t = la(); lame(659, t, 0.1); lame(880, t + 0.09, 0.1); } }

  // ---------- la berceuse ----------
  // t : depuis qu'il a ouvert un œil. L'air suit la lune : une ligne par aller-retour, huit temps par ligne. On prévoit un tiers de seconde d'avance.
  var fait = -1, lancement = null;
  function berceuse(t, cle, volume) {
    if (!pret()) return; if (cle !== lancement) { lancement = cle; fait = -1; } var P = G.BERCE.periode, b = P / 8, t0 = G.BERCE.annonce, k = volume || 1, l = Math.floor((t + 0.35 - t0) / P), i, j, u;
    for (i = Math.max(0, l - 1); i <= l; i++) { var ligne = G.AIR[((i % 4) + 4) % 4]; u = 0; for (j = 0; j < ligne.length; j++) { var n = i * 100 + j, q = t0 + i * P + u * b - t; if (n > fait && q < 0.35) { fait = n; if (q > -0.12) { var T = la() + Math.max(0, q); lame(hz(ligne[j][0] + 12), T, 0.17 * k); note(hz(ligne[j][0]), T, ligne[j][1] * b, 0.11 * k, 'triangle'); if (u % 4 === 0) note(hz(i % 2 && u ? -5 : 0) / 2, T, b * 3, 0.16 * k, 'triangle'); } } u += ligne[j][1]; } }
  }
  function oeil() { if (pret()) { var t = la(); gorge(t, 0.5, 0.5, [260, 420], [600, 1400], 22); [0, 0.16, 0.32].forEach(function (d, i) { note(392 + i * 60, t + d, 0.2, 0.16, 'square'); }); } }
  function rendort() { if (pret()) { var t = la(); [12, 9, 7, 4, 0].forEach(function (n, i) { lame(hz(n + 7), t + i * 0.14, 0.12); }); bebe('soupir'); } }
  function hurle() { if (pret()) { bebe('pleure'); var t = la(); [0, -2, -5, -9].forEach(function (n, i) { note(hz(n), t + i * 0.18, 0.3, 0.14, 'triangle'); }); } }
  function soleil() { if (!pret()) return; var t = la(); [0, 4, 7, 12, 16, 19, 24].forEach(function (n, i) { lame(hz(n), t + i * 0.13, 0.14); }); [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]].forEach(function (a, i) { a.forEach(function (n) { note(hz(n), t + 1 + i * 0.42, 0.7, 0.07, 'triangle'); }); }); for (var i = 0; i < 9; i++) note(2100 + Math.random() * 1500, t + 1 + Math.random() * 2.4, 0.09, 0.05); }
  return { vacarme: vacarme, prevenir: prevenir, calme: calme, claque: claque, bebe: bebe, pleurer: pleurer, scratch: scratch, plop: plop, tape: tape, lamelle: lamelle, bon: bon, rate: rate, pris: pris, berceuse: berceuse, oeil: oeil, rendort: rendort, hurle: hurle, soleil: soleil, rare: rare };
})();
