// Criaturas, la voix : ce fichier écoute un bruit, le réduit à un dessin (hauteur, force, grain, couleur), compare deux bruits, les déforme et les rejoue avec la voix d'un monstre.
// Aucun son ne quitte le téléphone : seul ce dessin part, quarante mesures par seconde. Rien ici ne touche à la page, donc le PC et les essais s'en servent aussi.
var CriaturasVoix = (function () {
  var PAS = 0.025, B = 10, LONG = 3.2, LONGUEST = 4.8, BASE = 55; // PAS : une mesure, en secondes. LONG : le plus long cri de naissance. LONGUEST : une fois déformé.
  var BORDS = [110, 300, 480, 720, 1050, 1500, 2100, 2900, 4000, 5600, 8200]; // les dix bandes de la couleur, en hertz
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function demi(hz) { return 12 * Math.log(hz / BASE) / Math.LN2; } // en demi-tons au-dessus de 55 Hz
  function hertz(d) { return BASE * Math.pow(2, d / 12); }
  function mediane(l) { if (!l.length) return 0; var s = l.slice().sort(function (a, b) { return a - b; }); return s[s.length >> 1]; }

  // ---------- écouter ----------
  // Une transformée de Fourier, avec ses tables prêtes d'avance.
  function Fourier(n) {
    var co = new Float32Array(n / 2), si = new Float32Array(n / 2), rang = new Uint16Array(n), i, j, b = Math.round(Math.log(n) / Math.LN2);
    for (i = 0; i < n / 2; i++) { co[i] = Math.cos(2 * Math.PI * i / n); si[i] = Math.sin(2 * Math.PI * i / n); }
    for (i = 0; i < n; i++) { var r = 0; for (j = 0; j < b; j++) r |= (i >> j & 1) << (b - 1 - j); rang[i] = r; }
    var re = new Float32Array(n), im = new Float32Array(n);
    return function (x) { // rend l'énergie de chaque raie
      var t, k, a, c, d, e, f; for (t = 0; t < n; t++) { re[rang[t]] = x[t]; im[t] = 0; }
      for (var taille = 2; taille <= n; taille *= 2) { var moitie = taille / 2, saut = n / taille; for (t = 0; t < n; t += taille) for (k = 0; k < moitie; k++) { a = t + k; c = a + moitie; d = k * saut; e = re[c] * co[d] + im[c] * si[d]; f = im[c] * co[d] - re[c] * si[d]; re[c] = re[a] - e; im[c] = im[a] - f; re[a] += e; im[a] += f; } }
      var P = new Float32Array(n / 2); for (t = 0; t < n / 2; t++) P[t] = re[t] * re[t] + im[t] * im[t]; return P;
    };
  }
  // La hauteur d'une note, et sa netteté de 0 (bruit) à 1 (note pure). Le son est comparé à lui-même, décalé d'un cran après l'autre (méthode de McLeod), de 60 à 1700 Hz.
  function note(x, fs) {
    var k = Math.max(1, Math.round(fs / 16000)), n = Math.floor(x.length / k), f = fs / k, y = new Float32Array(n), i, j, t, m = 0; for (i = 0; i < n; i++) { t = 0; for (j = 0; j < k; j++) t += x[i * k + j]; y[i] = t / k; m += y[i] / n; } for (i = 0; i < n; i++) y[i] -= m;
    var bas = Math.max(3, Math.floor(f / 1700)), haut = Math.min(Math.floor(n * 0.62), Math.ceil(f / 60)), r = new Float32Array(haut + 2), c2 = new Float64Array(n + 1), max = 0; for (i = 0; i < n; i++) c2[i + 1] = c2[i] + y[i] * y[i];
    for (t = bas - 1; t <= haut + 1; t++) { var a = 0; for (i = 0; i < n - t; i++) a += y[i] * y[i + t]; r[t] = 2 * a / (c2[n - t] + c2[n] - c2[t] + 1e-9); }
    for (t = bas; t <= haut; t++) if (r[t] > r[t - 1] && r[t] >= r[t + 1] && r[t] > max) max = r[t];
    if (max < 0.3) return { hz: 0, net: Math.max(0, max) };
    for (t = bas; t <= haut; t++) if (r[t] > r[t - 1] && r[t] >= r[t + 1] && r[t] > max * 0.88) { var c = r[t - 1] - 2 * r[t] + r[t + 1]; return { hz: f / (t + (c ? (r[t - 1] - r[t + 1]) / (2 * c) : 0)), net: Math.min(1, max) }; }
    return { hz: 0, net: 0 };
  }
  var CHANTE = 0.32; // au-dessus, l'oreille entend une note ; en dessous, un souffle ou une râpe
  // Une note claire donne sa hauteur. Sans elle, c'est la couleur du souffle qui la donne.
  function entendre(m) {
    var s = 1e-9, c = 0, k, e; for (k = 0; k < B; k++) { e = Math.pow(10, (m.b[k] - 1) * 4.2); s += e; c += e * Math.sqrt(BORDS[k] * BORDS[k + 1]); }
    m.v = borne((m.net - 0.42) / 0.46, 0, 1); m.p = m.v > CHANTE && m.hz ? demi(m.hz) : demi(100 * Math.pow(borne(c / s, 300, 6500) / 300, 0.82)); return m;
  }
  // Une oreille : on lui donne les 2048 derniers échantillons du micro, elle rend une mesure { dB, p, v, b }. p : la hauteur en demi-tons ; sans note claire, la hauteur du bruit (« pchhh » est aigu, « brrr » est grave).
  function Oreille(fs) {
    var N = 2048, F = Fourier(N), fen = new Float32Array(N), y = new Float32Array(N), i; for (i = 0; i < N; i++) fen[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
    return function (x) {
      var s = 0, i, k, b = [], tot = 1e-12, P, q; for (i = N / 2; i < N; i++) s += x[i] * x[i]; for (i = 0; i < N; i++) y[i] = x[i] * fen[i]; P = F(y);
      for (k = 0; k < B; k++) { var a = Math.max(1, Math.floor(BORDS[k] * N / fs)), z = Math.min(N / 2, Math.floor(BORDS[k + 1] * N / fs)), e = 0; for (i = a; i < z; i++) e += P[i]; b.push(e); tot += e; }
      q = note(x, fs); return entendre({ dB: 10 * Math.log(s / (N / 2) + 1e-12) / Math.LN10, net: q.net, hz: q.hz, b: b.map(function (e) { return borne(1 + 10 * Math.log(e / tot + 1e-9) / Math.LN10 / 42, 0, 1); }) });
    };
  }

  // ---------- un cri ----------
  // { n, p[], e[], v[], b[n * 10], force } : hauteur en demi-tons, force de 0 à 1 (1 : le plus fort de ce cri), netteté de 0 à 1, couleur, et la force réelle entendue au micro.
  function vide(n) { return { n: n, p: new Float32Array(n), e: new Float32Array(n), v: new Float32Array(n), b: new Float32Array(n * B), force: 0.7, sol: 0 }; }
  // Le bruit de la pièce, appris quand personne ne joue : son niveau moyen, ses sursauts et sa couleur.
  function Fond() { return { dB: -62, saut: 4, b: null }; }
  function apprendre(f, m, dt) {
    var u = 1 - Math.exp(-dt / (m.dB < f.dB - 12 ? 0.4 : 1.5)), e = Math.pow(10, f.dB / 10), k; e += (Math.pow(10, m.dB / 10) - e) * u; f.saut += (Math.max(0, m.dB - f.dB) * 1.6 + 1 - f.saut) * (1 - Math.exp(-dt / 2.5)); f.dB = borne(10 * Math.log(e + 1e-12) / Math.LN10, -78, -20);
    if (!f.b) f.b = m.b.slice(); else for (k = 0; k < B; k++) f.b[k] += (m.b[k] - f.b[k]) * u;
  }
  // Dans une fête, les voix des autres bouchent les silences du cri et le salissent : on retire de chaque mesure l'énergie de la pièce, bande par bande.
  function nettoyer(m, dB, b) {
    if (m.net === undefined || !b) return m; var S = Math.pow(10, m.dB / 10), N = Math.pow(10, dB / 10), r = 1 - N / S, l = [], tot = 0, k, x; if (r > 0.995) return m; if (r < 0.15) return { t: m.t, dB: -120, p: m.p, v: m.v, b: m.b };
    for (k = 0; k < B; k++) { x = Math.max(S * 6e-5, S * Math.pow(10, (m.b[k] - 1) * 4.2) - N * Math.pow(10, (b[k] - 1) * 4.2)); l.push(x); tot += x; }
    m = entendre({ dB: m.dB + 10 * Math.log(r) / Math.LN10, net: Math.min(1, m.net / Math.max(0.6, r)), hz: m.hz, b: l.map(function (y) { return borne(1 + Math.log(y / tot) / Math.LN10 / 4.2, 0, 1); }), t: m.t }); return m;
  }
  // Des mesures prises n'importe quand (une image d'écran sur deux, par exemple) à un cri propre : une mesure toutes les 25 ms, sans les blancs du début et de la fin. fond : le bruit de la pièce (Fond, ou un simple niveau en dB). Rend null si l'on n'a rien entendu.
  function composer(l, fond, long) {
    if (l.length < 4) return null; var i, j, haut = -120, sol = -120, bruit = fond === undefined ? -70 : fond, seuil; l.forEach(function (m) { if (m.dB > haut) haut = m.dB; });
    if (fond && fond.b) { bruit = l.map(function (m) { return m.dB; }).sort(function (x, y) { return x - y; })[Math.floor(l.length * 0.06)]; bruit = Math.min(fond.dB, bruit + 4); l = l.map(function (m) { return nettoyer(m, bruit, fond.b); }); sol = Math.min(haut - 9, bruit + borne(fond.saut, 2, 9)); } else if (fond && typeof fond === 'object') bruit = fond.dB;
    if (haut < -52 || haut < (fond === undefined ? -120 : bruit) + 6) return null; seuil = Math.max(haut - 24, sol > -120 ? sol : Math.min(haut - 8, bruit + 5));
    // Le cri commence et finit là où la force tient vraiment : un éclat isolé de la pièce, avant ou après, n'en fait pas partie.
    var tenue = l.map(function (m, k) { return l.length < 24 ? m.dB : mediane(l.slice(Math.max(0, k - 2), k + 3).map(function (q) { return q.dB; })); }), a = 0, z = l.length - 1; while (a < z && tenue[a] < seuil) a++; while (z > a && tenue[z] < seuil) z--;
    if (sol > -120) { a = rogner(a, z, 1); z = rogner(z, a, -1); }
    function rogner(de, vers, pas) { var k = de, pic = -120, vide = -1; for (; k !== vers; k += pas) { if (tenue[k] >= seuil) { if (vide >= 0 && Math.abs(l[k].t - l[vide].t) > 280 && pic < Math.min(haut - 9, sol + 4)) return k; vide = -1; pic = Math.max(pic, tenue[k]); if (pic >= haut - 9) return de; } else if (vide < 0) vide = k; } return de; } var d0 = l[a].t, d1 = Math.min(l[z].t, d0 + (long || LONG) * 1000), n = Math.round((d1 - d0) / 1000 / PAS) + 1; if (n < 5) return null;
    var c = vide(n); j = a; for (i = 0; i < n; i++) { var t = d0 + i * PAS * 1000; while (j < l.length - 2 && l[j + 1].t <= t) j++; var m = l[j], o = l[Math.min(l.length - 1, j + 1)], u = o.t > m.t ? borne((t - m.t) / (o.t - m.t), 0, 1) : 0, k; c.p[i] = Math.abs(o.p - m.p) < 5 ? m.p + (o.p - m.p) * u : u < 0.5 ? m.p : o.p; c.v[i] = m.v + (o.v - m.v) * u; k = m.dB + (o.dB - m.dB) * u; c.e[i] = k < sol ? 0 : borne(1 + (k - haut) / 26, 0, 1); for (k = 0; k < B; k++) c.b[i * B + k] = m.b[k] + (o.b[k] - m.b[k]) * u; }
    // Une mesure seule qui saute d'une octave est une erreur d'écoute : la médiane de cinq l'efface.
    var p = Array.prototype.slice.call(c.p); for (i = 0; i < n; i++) c.p[i] = borne(mediane(p.slice(Math.max(0, i - 2), i + 3)), 0, 62); c.force = borne((haut + 46) / 40, 0, 1); c.sol = borne(1 + (sol - haut) / 26, 0, 0.66); c.debut = d0; return c;
  }
  // Un cri tient dans un petit texte : treize signes par mesure, sans guillemet ni barre oblique inverse.
  function signe(x) { var c = 35 + Math.round(borne(x, 0, 1) * 90); return String.fromCharCode(c >= 92 ? c + 1 : c); }
  function valeur(s, i) { var c = s.charCodeAt(i); return borne((c > 92 ? c - 1 : c) - 35, 0, 90) / 90; }
  function coder(c) { var s = signe(c.force), i, k; for (i = 0; i < c.n; i++) { s += signe(c.p[i] / 63) + signe(c.e[i]) + signe(c.v[i]); for (k = 0; k < B; k++) s += signe(c.b[i * B + k]); } return c.sol > 0.01 ? s + signe(c.sol) : s; }
  function decoder(s) {
    if (typeof s !== 'string' || s.length < 1 + 5 * (B + 3) || s.length > 2 + Math.ceil(LONGUEST / PAS + 2) * (B + 3) || (s.length - 1) % (B + 3) > 1 || !/^[#-[\]-~]+$/.test(s)) return null;
    var c = vide(Math.floor((s.length - 1) / (B + 3))), i, k, q = 1; c.force = valeur(s, 0); for (i = 0; i < c.n; i++) { c.p[i] = valeur(s, q++) * 63; c.e[i] = valeur(s, q++); c.v[i] = valeur(s, q++); for (k = 0; k < B; k++) c.b[i * B + k] = valeur(s, q++); } if (q < s.length) c.sol = valeur(s, q); return c;
  }
  function duree(c) { return c.n * PAS; }

  // ---------- ce qu'un bruit a de particulier ----------
  // Tout est entre 0 et 1, sauf saccades (de 1 à 9) et duree (en secondes). C'est de là que sort le monstre (criaturas-genes.js).
  function traits(c) {
    var i, k, n = c.n, fort = [], haut = [], poids = 0, rauque = 0, souffle = 0, clair = 0, lisse = lisser(c.e, 2), saccades = 0, monte = true, creux = 0, pic = 0;
    for (i = 0; i < n; i++) if (c.e[i] > 0.35) { fort.push(i); haut.push(c.p[i]); }
    var med = mediane(haut), moy = lisser(c.p, 9), vague = 0, chante = 0, saut = 0;
    fort.forEach(function (i) {
      var w = c.e[i], hf = 0, bf = 0; for (k = 0; k < B; k++) { var e = Math.pow(10, (c.b[i * B + k] - 1) * 4.2); if (k >= 6) hf += e; else if (k >= 3) bf += e * 0.5; }
      var siffle = borne(hf * 2.2, 0, 1); poids += w; souffle += w * (1 - c.v[i]) * siffle; rauque += w * (1 - c.v[i]) * (1 - siffle); clair += w * borne(bf + hf * 1.6, 0, 1); if (c.v[i] > 0.3) { vague += w * Math.min(3, Math.abs(c.p[i] - moy[i])); chante += w; }
      if (i && c.e[i - 1] > 0.35 && c.v[i] > 0.3) saut += w * Math.min(3, Math.abs(c.p[i] - c.p[i - 1]));
    });
    poids = poids || 1;
    // Une saccade : un sommet de force, séparé du précédent par un vrai creux.
    for (i = 0; i < n; i++) { var x = lisse[i]; if (monte) { if (x > pic) pic = x; if (x < pic * 0.66 && pic > 0.4) { saccades++; monte = false; creux = x; } } else { if (x < creux) creux = x; if (x > Math.max(0.4, creux + 0.2, creux * 1.4)) { monte = true; pic = x; } } } if (monte && pic > 0.4) saccades++;
    var q = Math.max(1, Math.round(haut.length / 4)), debut = mediane(haut.slice(0, q)), fin = mediane(haut.slice(-q));
    return { hauteur: borne((med - 9) / 34, 0, 1), demi: med, duree: n * PAS, saccades: borne(saccades, 1, 9), force: c.force, rauque: borne(rauque / poids * 1.7 + saut / poids * 0.16, 0, 1), souffle: borne(souffle / poids * 1.4, 0, 1), clair: borne(clair / poids * 1.05, 0, 1), vague: borne((vague / (chante + poids * 0.15) - 0.25) / 1.5, 0, 1), pente: borne((fin - debut) / 14, -1, 1) };
  }
  function lisser(l, r) { var n = l.length, o = new Float32Array(n), i, j; for (i = 0; i < n; i++) { var s = 0, k = 0; for (j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += l[j]; k++; } o[i] = s / k; } return o; }

  // ---------- les déformations ----------
  // Le cri d'un assaut est celui d'un monstre, tel quel ou déformé. Tous les joueurs refont le même : la déformation grossit le gain et la perte, jamais les chances.
  // fois : ce que valent les kilos en jeu. dit : la consigne. ok : seulement si le cri s'y prête.
  var FORMES = {
    normal: { nom: 'Tel quel', icone: '👄', dit: 'Le même cri, exactement.', fois: 1 },
    vite: { nom: 'À toute vitesse', icone: '⏩', dit: 'Le même cri, deux fois plus vite.', fois: 1.5, ok: function (c, t) { return t.duree > 0.7; } },
    lent: { nom: 'Au ralenti', icone: '🐌', dit: 'Le même cri, au ralenti.', fois: 1.5, ok: function (c, t) { return t.duree < 2.6; } },
    aigu: { nom: 'Voix de souris', icone: '🐭', dit: 'Le même cri, tout en aigu.', fois: 1.5, ok: function (c, t) { return t.hauteur < 0.6; } },
    grave: { nom: 'Voix d’ogre', icone: '👹', dit: 'Le même cri, le plus grave possible.', fois: 1.5, ok: function (c, t) { return t.hauteur > 0.45; } },
    question: { nom: 'En question', icone: '❓', dit: 'Le même cri, comme si tu posais une question.', fois: 1.5, ok: function (c, t) { return t.pente < 0.5; } },
    hoquet: { nom: 'Avec le hoquet', icone: '🤭', dit: 'Le même cri, coupé par le hoquet.', fois: 2, ok: function (c, t) { return t.saccades < 6; } },
    grelot: { nom: 'En grelottant', icone: '🥶', dit: 'Le même cri, en grelottant de froid.', fois: 2, ok: function (c, t) { return t.vague < 0.7 && t.duree > 0.5; } },
    envers: { nom: 'À l’envers', icone: '🙃', dit: 'Le même cri, à l’envers.', fois: 2, ok: function (c, t) { return Math.abs(t.pente) > 0.12 || t.vague > 0.25 || t.saccades > 1; } },
  };
  function tirer(c, n, f) { var o = vide(n), i, k; o.force = c.force; o.sol = c.sol; for (i = 0; i < n; i++) { var x = borne(f(i), 0, c.n - 1), a = Math.floor(x), z = Math.min(c.n - 1, a + 1), u = x - a; o.p[i] = Math.abs(c.p[z] - c.p[a]) < 5 ? c.p[a] + (c.p[z] - c.p[a]) * u : c.p[u < 0.5 ? a : z]; o.e[i] = c.e[a] + (c.e[z] - c.e[a]) * u; o.v[i] = c.v[a] + (c.v[z] - c.v[a]) * u; for (k = 0; k < B; k++) o.b[i * B + k] = c.b[a * B + k] + (c.b[z * B + k] - c.b[a * B + k]) * u; } return o; }
  function etirer(c, k) { var n = Math.max(6, Math.round(c.n * k)); return tirer(c, n, function (i) { return i * (c.n - 1) / (n - 1); }); }
  function deformer(c, cle) {
    var o = etirer(c, 1), i, n, med = traits(c).demi; if (cle === 'vite') return etirer(c, 0.55); if (cle === 'lent') return etirer(c, 1.7); if (cle === 'envers') return tirer(c, c.n, function (i) { return c.n - 1 - i; });
    if (cle === 'aigu' || cle === 'grave') { var d = cle === 'aigu' ? Math.max(9, 37 - med) : Math.min(-9, 15 - med); for (i = 0; i < o.n; i++) o.p[i] = borne(o.p[i] + d, 2, 60); }
    if (cle === 'question') { n = Math.max(6, Math.round(o.n * 0.5)); for (i = 0; i < n; i++) { var u = (i + 1) / n; o.p[o.n - n + i] = borne(o.p[o.n - n + i] + 13 * u * u, 0, 61); o.e[o.n - n + i] = Math.max(o.e[o.n - n + i], 0.55 * (1 - u * 0.3)); } }
    if (cle === 'grelot') for (i = 0; i < o.n; i++) { var s = Math.sin(i * PAS * 2 * Math.PI * 6.5); o.p[i] = borne(o.p[i] + 2.4 * s, 0, 61); o.e[i] *= 0.72 + 0.28 * s; }
    if (cle === 'hoquet') { var c2 = c.n * PAS > 2.1 ? etirer(c, 2.1 / (c.n * PAS)) : c, on = 7, off = 5, k = Math.ceil(c2.n / on), j; o = vide(c2.n + (k - 1) * off); o.force = c.force; o.sol = c.sol; for (i = j = 0; i < o.n; i++) { var dans = i % (on + off) < on, src = Math.min(c2.n - 1, j); o.p[i] = c2.p[src]; o.v[i] = c2.v[src]; o.e[i] = dans ? Math.max(0.3, c2.e[src]) : 0; o.b.set(c2.b.subarray(src * B, src * B + B), i * B); if (dans) j++; } }
    return o;
  }
  // Une greffe : la fin d'un autre cri recousue sur le sien. C'est comme cela qu'un monstre mute d'une soirée à l'autre. Jamais plus long que le plus long cri de naissance.
  function greffer(c, autre, part) {
    var garde = Math.max(5, Math.round(c.n * (1 - part))), pris = Math.max(5, Math.min(Math.round(autre.n * 0.4), Math.round(LONG / PAS * 0.4))), k = Math.min(1, LONG / PAS / (garde + pris)); garde = Math.round(garde * k); pris = Math.floor(pris * k);
    var o = vide(garde + pris), a = tirer(c, garde, function (i) { return i; }), z = tirer(autre, pris, function (i) { return autre.n - pris + i; }), ecart = borne((traits(c).demi - traits(autre).demi) * 0.6, -14, 14), i; o.force = c.force; o.sol = c.sol;
    o.p.set(a.p); o.e.set(a.e); o.v.set(a.v); o.b.set(a.b); for (i = 0; i < pris; i++) { o.p[garde + i] = borne(z.p[i] + ecart, 0, 61); o.e[garde + i] = z.e[i]; o.v[garde + i] = z.v[i]; } o.b.set(z.b, garde * B); return o;
  }

  // ---------- se ressemblent-ils ? ----------
  // On aligne les deux cris au mieux (déformation temporelle dynamique), puis on compare trois choses : la mélodie, le rythme, la matière. Seul le dessin de la mélodie compte, pas la note de départ : une voix grave et une voix aiguë partent à égalité.
  // registre : +1 si la consigne demande d'être aigu, -1 grave ; là, il faut vraiment y aller.
  function comparer(M, A, registre) {
    if (!A || A.n < 4) return { note: 0, juste: 0, melodie: 0, rythme: 0, matiere: 0 };
    // Dans le bruit, les passages les plus faibles d'un cri se perdent : on ne reproche à personne ce que la pièce a couvert. Sous le plancher de l'un, le silence vaut pour les deux.
    var sol = Math.max(M.sol || 0, A.sol || 0); if (sol > 0.02) { M = decouvert(M, sol); A = decouvert(A, sol); }
    var tm = traits(M), ta = traits(A), n = M.n, m = A.n, i, j, INF = 1e9, D = new Float32Array((n + 1) * (m + 1)).fill(INF), W = m + 1, pas = new Uint8Array((n + 1) * (m + 1)), bande = Math.max(14, Math.abs(n - m) + 10, Math.max(n, m) * 0.28);
    var mm = moyennes(M), ma = moyennes(A), dec = ecartDe(M, A, true), soufs = ecartDe(M, A, false), k;
    // De combien deux instants se trompent de note. Deux notes se comparent entre elles, deux souffles aussi (plus vaguement) ; une note contre un souffle, c'est une petite faute, pas trois octaves.
    function monte(i, j, d) { var a = M.v[i] > CHANTE, b = A.v[j] > CHANTE; return a && b ? Math.abs(A.p[j] - M.p[i] - d) : a || b ? 2.6 : 0.6 * Math.abs(A.p[j] - M.p[i] - soufs); }
    function cout(i, j) {
      var e1 = M.e[i], e2 = A.e[j], de = Math.abs(e1 - e2), f = Math.min(1, Math.min(e1, e2) * 2.6), dp = Math.min(1, monte(i, j, dec) / 7), dv = Math.abs(M.v[i] - A.v[j]);
      return 0.42 * de + f * (0.44 * dp + 0.14 * dv) ;
    }
    D[0] = 0; for (i = 1; i <= n; i++) for (j = Math.max(1, Math.floor(i * m / n - bande)); j <= Math.min(m, Math.ceil(i * m / n + bande)); j++) {
      var c = cout(i - 1, j - 1), a = D[(i - 1) * W + j - 1], b = D[(i - 1) * W + j] + 0.05, d = D[i * W + j - 1] + 0.05; if (a <= b && a <= d) { D[i * W + j] = a + c; pas[i * W + j] = 0; } else if (b <= d) { D[i * W + j] = b + c; pas[i * W + j] = 1; } else { D[i * W + j] = d + c; pas[i * W + j] = 2; }
    }
    var em = 0, wm = 0, er = 0, wr = 0, et = 0, l = [], tord = 0; i = n; j = m; while (i > 0 && j > 0) { l.push([i - 1, j - 1]); if (pas[i * W + j] === 0) { i--; j--; } else { tord++; if (pas[i * W + j] === 1) i--; else j--; } }
    // On recale la hauteur sur le chemin trouvé, sans aller plus loin que deux demi-tons de la médiane.
    var ec = []; l.forEach(function (q) { if (Math.min(M.e[q[0]], A.e[q[1]]) > 0.3 && Math.min(M.v[q[0]], A.v[q[1]]) > CHANTE) ec.push(A.p[q[1]] - M.p[q[0]]); }); k = borne(mediane(ec), dec - 2, dec + 2); if (!ec.length) k = dec;
    l.forEach(function (q) { var e1 = M.e[q[0]], e2 = A.e[q[1]], w = Math.min(e1, e2), dp = monte(q[0], q[1], k), s = 0, x; em += w * Math.min(8, Math.max(0, dp - 0.4)); wm += w; er += Math.max(e1, e2) * Math.abs(e1 - e2); wr += Math.max(e1, e2); for (x = 0; x < B; x++) s += Math.abs((M.b[q[0] * B + x] - mm[x]) - (A.b[q[1] * B + x] - ma[x])); et += w * (s / B + 0.9 * Math.abs(M.v[q[0]] - A.v[q[1]])); });
    wm = wm || 1; wr = wr || 1; em /= wm; er /= wr; et /= wm; var lent = Math.abs(Math.log(m / n) / Math.LN2), plat = tm.vague + Math.abs(tm.pente) * 0.6;
    // Un cri tout plat n'a pas de mélodie : la faire trembler se voit, mais elle compte moins, et le rythme davantage.
    var pm = 0.3 + 0.2 * borne(plat * 1.6, 0, 1), pr = 0.36, pt = 1 - pm - pr, melodie = Math.exp(-em / 2.9), rythme = Math.exp(-er / 0.36) * Math.exp(-Math.max(0, lent - 0.06) / 0.75) * Math.exp(-Math.max(0, tord / l.length - 0.16) / 0.9), matiere = Math.exp(-Math.max(0, et - 0.04) / 0.36), sac = Math.abs(tm.saccades - ta.saccades) / Math.max(tm.saccades, ta.saccades); rythme *= 1 - 0.4 * sac;
    var ton, note = pm * melodie + pr * rythme + pt * matiere; ton = registre ? borne(registre > 0 ? (ta.demi - 19) / 9 : (28 - ta.demi) / 9, 0, 1) : null; if (registre) note *= 0.6 + 0.4 * ton;
    // Une personne ordinaire qui s'applique fait environ 70, un tout autre bruit environ 15.
    note = borne((note - 0.3) / 0.66, 0, 1) * 100; return { note: Math.round(note), juste: note, melodie: Math.round(melodie * 100), rythme: Math.round(rythme * 100), matiere: Math.round(matiere * 100), ton: ton === null ? undefined : Math.round(ton * 100) };
  }
  // Ce qui dépasse du bruit : le reste devient du silence, et l'on coupe les bords muets.
  // De combien une voix est plus haute que l'autre, sur les notes (ou sur les souffles).
  function ecartDe(M, A, note) { function l(c) { var o = [], i; for (i = 0; i < c.n; i++) if (c.e[i] > 0.3 && (c.v[i] > CHANTE) === note) o.push(c.p[i]); return o; } var a = l(M), b = l(A); return a.length && b.length ? mediane(b) - mediane(a) : 0; }
  function decouvert(c, sol) {
    var a = 0, z = c.n - 1, o, i, bord = sol + 0.08 * (1 - sol); while (a < z && c.e[a] < bord) a++; while (z > a && c.e[z] < bord) z--; if (z - a < 4) return c; o = vide(z - a + 1); o.force = c.force; for (i = 0; i < o.n; i++) { o.p[i] = c.p[a + i]; o.v[i] = c.v[a + i]; o.e[i] = Math.max(0, (c.e[a + i] - sol) / (1 - sol)); } o.b.set(c.b.subarray(a * B, (z + 1) * B)); return o;
  }
  function moyennes(c) { var r = new Float32Array(B), w = 0, i, k; for (i = 0; i < c.n; i++) { w += c.e[i]; for (k = 0; k < B; k++) r[k] += c.b[i * B + k] * c.e[i]; } for (k = 0; k < B; k++) r[k] /= w || 1; return r; }

  // ---------- la voix du monstre ----------
  // Le dessin du bruit redevient un son, chanté par une gorge de monstre : une source (cordes vocales et souffle) que dix filtres colorent. voix : { ton, gorge, grogne, tremble } ; ton en demi-tons, gorge : la taille du crâne (0,7 petit, 1,4 énorme), grogne et tremble de 0 à 1.
  function chanter(c, fs, voix) {
    voix = voix || {}; var n = Math.round((c.n * PAS + 0.12) * fs), o = new Float32Array(n), ph = 0, ph2 = 0, sub = 0, i, k, graine = 1234567, F = [], gorge = voix.gorge || 1, gr = voix.grogne || 0, tr = voix.tremble || 0, ton = voix.ton || 0, max = 0;
    for (k = 0; k < B; k++) { var f0 = Math.min(fs * 0.45, Math.sqrt(BORDS[k] * BORDS[k + 1]) / gorge), bw = (BORDS[k + 1] - BORDS[k]) / gorge, w0 = 2 * Math.PI * f0 / fs, al = Math.sin(w0) / 2 * Math.min(1.6, bw / f0) * 0.9, a0 = 1 + al; F.push({ b: al / a0, a1: -2 * Math.cos(w0) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0, u1: 0, u2: 0, g: 0 }); }
    var e = 0, v = 0, p = c.p[0]; function bruit() { graine = graine * 16807 % 2147483647; return graine / 1073741823.5 - 1; }
    for (i = 0; i < n; i++) {
      var x = i / fs / PAS, a = Math.min(c.n - 1, Math.floor(x)), z = Math.min(c.n - 1, a + 1), u = Math.min(1, x - a), et = x >= c.n ? 0 : c.e[a] + (c.e[z] - c.e[a]) * u, pt = Math.abs(c.p[z] - c.p[a]) < 7 ? c.p[a] + (c.p[z] - c.p[a]) * u : c.p[z], t = i / fs;
      e += (et - e) * 0.004; p += (pt - p) * 0.006; v += ((c.v[a] + (c.v[z] - c.v[a]) * u) - v) * 0.006;
      var hz = hertz(p + ton + tr * 1.4 * Math.sin(t * 43)), d = hz / fs; ph += d; if (ph >= 1) ph -= 1; ph2 += d * 1.007; if (ph2 >= 1) ph2 -= 1; sub += d / 2; if (sub >= 1) sub -= 1;
      // Une dent de scie adoucie (polyBLEP), doublée à peine faux, et une octave en dessous qui grogne.
      var s = dent(ph, d) * 0.6 + dent(ph2, d) * 0.4; s *= 1 - gr * 0.5 * (sub < 0.5 ? 1 : 0); s = s * v * 0.9 + bruit() * (1 - v) * 0.75 + bruit() * gr * 0.12 * v; if (gr) s += Math.sin(sub * 6.2832) * gr * 0.5 * v;
      var y = 0, am = e <= 0.02 ? 0 : Math.pow(10, (e - 1) * 1.3); for (k = 0; k < B; k++) { var q = F[k], g = c.b[a * B + k] + (c.b[z * B + k] - c.b[a * B + k]) * u; g = Math.pow(10, (g - 1) * 2.1); q.g += (g - q.g) * 0.01; var r = q.b * (s - q.x2) - q.a1 * q.y1 - q.a2 * q.y2; q.x2 = q.x1; q.x1 = s; q.y2 = q.y1; q.y1 = r; y += r * q.g; }
      y = Math.tanh(y * am * 2.6); o[i] = y; if (Math.abs(y) > max) max = Math.abs(y);
    }
    var fin = Math.round(fs * 0.012); for (i = 0; i < n; i++) { o[i] *= 0.92 / (max || 1); if (i < fin) o[i] *= i / fin; if (i > n - fin) o[i] *= (n - i) / fin; } return o;
  }
  function dent(p, d) { var y = 2 * p - 1; if (p < d) { p /= d; y -= p + p - p * p - 1; } else if (p > 1 - d) { p = (p - 1) / d; y -= p * p + p + p + 1; } return y; }

  return { PAS: PAS, B: B, LONG: LONG, LONGUEST: LONGUEST, BORDS: BORDS, FORMES: FORMES, Oreille: Oreille, note: note, demi: demi, hertz: hertz, borne: borne, mediane: mediane, lisser: lisser, vide: vide, composer: composer, Fond: Fond, apprendre: apprendre, coder: coder, decoder: decoder, duree: duree, traits: traits, etirer: etirer, deformer: deformer, greffer: greffer, comparer: comparer, chanter: chanter };
})();
if (typeof globalThis !== 'undefined') globalThis.CriaturasVoix = CriaturasVoix;
